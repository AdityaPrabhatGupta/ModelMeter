import { env } from '../../config/env.js';
import { workloadExtractionJsonSchema } from './extractionSchema.js';
import { workloadExtractionPrompt } from './prompts/workloadExtraction.js';
import { AiIntakeError, type AiWorkloadProvider, type ProviderUsage, type RetryGuidance } from './types.js';

type GroqResponse = {
  choices?: Array<{ message?: { content?: string | null; refusal?: string | null } }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number };
};

type GroqError = { error?: { code?: string | null; type?: string; message?: string } };

const GROQ_CHAT_COMPLETIONS_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MAX_RETRY_WAIT_MS = 3_000;
const DEFAULT_RETRY_DELAY_MS = 500;
const DEFAULT_RETRY_ESTIMATE_SECONDS = 30;
const MAX_ERROR_MESSAGE_LENGTH = 240;

const defaultSleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const extractRateLimitHeaders = (headers: Headers): Record<string, string> | undefined => {
  const collected: Record<string, string> = {};
  headers.forEach((value, key) => {
    const normalized = key.toLowerCase();
    if (normalized.startsWith('x-ratelimit-')) collected[normalized] = value;
  });
  return Object.keys(collected).length > 0 ? collected : undefined;
};

/**
 * Parses an HTTP Retry-After header (seconds or HTTP-date) into milliseconds.
 */
export function parseRetryAfterMs(headerValue: string | null, nowMs: number = Date.now()): number | undefined {
  if (!headerValue) return undefined;
  const trimmed = headerValue.trim();
  if (!trimmed) return undefined;
  if (/^\d+(\.\d+)?$/.test(trimmed)) return Math.max(0, Math.round(Number(trimmed) * 1000));
  const targetMs = Date.parse(trimmed);
  return Number.isFinite(targetMs) ? Math.max(0, targetMs - nowMs) : undefined;
}

const logFailure = (status: number, model: string, response: Response, payload: GroqError): void => {
  const message = payload.error?.message?.trim().slice(0, MAX_ERROR_MESSAGE_LENGTH);
  console.warn('Groq intake provider rejected request', {
    status,
    model,
    code: payload.error?.code ?? undefined,
    type: payload.error?.type ?? undefined,
    message: message || undefined,
    retryAfter: response.headers.get('retry-after') ?? undefined,
    rateLimitHeaders: extractRateLimitHeaders(response.headers),
  });
};

export interface GroqProviderConfig {
  apiKey?: string;
  model: string;
  fallbackModel?: string;
  maxOutputTokens: number;
  timeoutMs: number;
  maxRetryWaitMs?: number;
  defaultRetryDelayMs?: number;
  retryEstimateSeconds?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

const defaultConfig = (): GroqProviderConfig => ({
  apiKey: env.GROQ_API_KEY,
  model: env.GROQ_MODEL,
  fallbackModel: env.GROQ_FALLBACK_MODEL,
  maxOutputTokens: env.LLM_MAX_OUTPUT_TOKENS,
  timeoutMs: env.LLM_TIMEOUT_MS,
  retryEstimateSeconds: env.LLM_RETRY_ESTIMATE_SECONDS,
});

interface RateLimitTracker {
  latestRetryTargetAtMs?: number;
}

/**
 * Calls Groq Chat Completions with structured JSON extraction, bounded 429 retry, and optional model fallback.
 */
export class GroqWorkloadProvider implements AiWorkloadProvider {
  constructor(private readonly config: GroqProviderConfig = defaultConfig()) {}

  async extract(description: string): Promise<{ raw: unknown; usage?: ProviderUsage }> {
    if (!this.config.apiKey) throw new AiIntakeError('AI_NOT_CONFIGURED', 503, 'AI workload intake is not configured.');
    const now = this.config.now ?? Date.now;
    const deadline = now() + this.config.timeoutMs;
    const fallbackModel = this.config.fallbackModel?.trim();
    const hasFallback = Boolean(fallbackModel && fallbackModel !== this.config.model);
    const tracker: RateLimitTracker = {};

    try {
      return await this.extractWithModel(this.config.model, description, deadline, true, tracker);
    } catch (error) {
      if (!(error instanceof AiIntakeError) || error.code !== 'AI_PROVIDER_RATE_LIMITED' || !hasFallback || !fallbackModel) {
        throw error;
      }
      console.warn('Groq primary model rate limited; trying fallback model', {
        primaryModel: this.config.model,
        fallbackModel,
      });
      const result = await this.extractWithModel(fallbackModel, description, deadline, false, tracker);
      console.info('Groq intake extraction succeeded with fallback model', {
        primaryModel: this.config.model,
        model: fallbackModel,
      });
      return result;
    }
  }

  private async extractWithModel(
    model: string,
    description: string,
    deadline: number,
    allowRateLimitRetry: boolean,
    tracker: RateLimitTracker,
  ): Promise<{ raw: unknown; usage?: ProviderUsage }> {
    let strict = true;
    let strictFallbackUsed = false;
    let rateLimitRetried = false;

    while (true) {
      const response = await this.sendRequest(model, description, strict, deadline);

      if (response.status === 400 && strict && !strictFallbackUsed) {
        console.info('Groq strict structured output unavailable; retrying JSON mode', { model });
        strict = false;
        strictFallbackUsed = true;
        continue;
      }

      if (response.ok) return this.parseSuccessResponse(response);

      const payload = (await response.json().catch(() => ({}))) as GroqError;
      logFailure(response.status, model, response, payload);

      if (response.status === 401 || response.status === 403) {
        throw new AiIntakeError('AI_AUTHENTICATION_FAILED', 502, 'The AI intake service is temporarily unavailable.');
      }

      if (response.status === 429) {
        const nowMs = (this.config.now ?? Date.now)();
        const retryAfterHeader = response.headers.get('retry-after');
        const parsedRetryAfterMs = parseRetryAfterMs(retryAfterHeader, nowMs);
        if (parsedRetryAfterMs !== undefined && parsedRetryAfterMs > 0) {
          tracker.latestRetryTargetAtMs = nowMs + parsedRetryAfterMs;
        }

        const waitMs = this.resolveRetryDelayMs(parsedRetryAfterMs, deadline);
        if (allowRateLimitRetry && !rateLimitRetried && waitMs !== undefined) {
          rateLimitRetried = true;
          if (waitMs > 0) await (this.config.sleep ?? defaultSleep)(waitMs);
          continue;
        }
        throw new AiIntakeError(
          'AI_PROVIDER_RATE_LIMITED',
          429,
          'The AI intake provider is temporarily rate limited.',
          this.buildRetryGuidance(tracker.latestRetryTargetAtMs),
        );
      }

      throw new AiIntakeError('AI_PROVIDER_ERROR', 502, 'The AI intake service could not process this request.');
    }
  }

  private buildRetryGuidance(retryTargetAtMs: number | undefined): RetryGuidance {
    const nowMs = (this.config.now ?? Date.now)();
    if (retryTargetAtMs !== undefined && retryTargetAtMs > nowMs) {
      const retryAfterSeconds = Math.max(1, Math.ceil((retryTargetAtMs - nowMs) / 1000));
      return {
        retryAfterSeconds,
        retryAt: new Date(nowMs + retryAfterSeconds * 1000).toISOString(),
        retryReason: 'provider_rate_limit',
      };
    }
    const retryAfterSeconds = this.config.retryEstimateSeconds ?? DEFAULT_RETRY_ESTIMATE_SECONDS;
    return {
      retryAfterSeconds,
      retryAt: new Date(nowMs + retryAfterSeconds * 1000).toISOString(),
      retryReason: 'provider_rate_limit_estimated',
    };
  }

  private resolveRetryDelayMs(parsedRetryAfterMs: number | undefined, deadline: number): number | undefined {
    const nowMs = (this.config.now ?? Date.now)();
    const maxWait = this.config.maxRetryWaitMs ?? MAX_RETRY_WAIT_MS;
    const defaultDelay = Math.min(this.config.defaultRetryDelayMs ?? DEFAULT_RETRY_DELAY_MS, maxWait);
    // Respect large Retry-After values by not retrying early and not blocking past maxWait.
    if (parsedRetryAfterMs !== undefined && parsedRetryAfterMs > maxWait) return undefined;
    const waitMs = parsedRetryAfterMs ?? defaultDelay;
    const remainingMs = deadline - nowMs;
    return waitMs < remainingMs ? waitMs : undefined;
  }

  private async sendRequest(model: string, description: string, strict: boolean, deadline: number): Promise<Response> {
    const nowMs = (this.config.now ?? Date.now)();
    const remainingMs = deadline - nowMs;
    if (remainingMs <= 0) {
      throw new AiIntakeError('AI_TIMEOUT', 504, 'The AI intake service timed out. Please try again.');
    }

    const systemPrompt = strict
      ? workloadExtractionPrompt
      : `${workloadExtractionPrompt}\nUse this exact JSON Schema when producing the JSON object: ${JSON.stringify(workloadExtractionJsonSchema)}`;
    const responseFormat = strict
      ? { type: 'json_schema', json_schema: { name: 'workload_extraction', strict: true, schema: workloadExtractionJsonSchema } }
      : { type: 'json_object' };

    try {
      return await fetch(GROQ_CHAT_COMPLETIONS_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.config.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: description },
          ],
          max_completion_tokens: this.config.maxOutputTokens,
          response_format: responseFormat,
        }),
        signal: AbortSignal.timeout(remainingMs),
      });
    } catch (error) {
      const timedOut = error instanceof DOMException && error.name === 'TimeoutError';
      console.warn('Groq intake transport failure', { model, kind: timedOut ? 'timeout' : 'network' });
      throw new AiIntakeError(
        timedOut ? 'AI_TIMEOUT' : 'AI_PROVIDER_UNAVAILABLE',
        timedOut ? 504 : 503,
        timedOut ? 'The AI intake service timed out. Please try again.' : 'The AI intake service is temporarily unavailable.',
      );
    }
  }

  private async parseSuccessResponse(response: Response): Promise<{ raw: unknown; usage?: ProviderUsage }> {
    const payload = (await response.json()) as GroqResponse;
    const message = payload.choices?.[0]?.message;
    if (message?.refusal || !message?.content) {
      throw new AiIntakeError('AI_MALFORMED_RESPONSE', 502, 'The AI intake service returned an incomplete response.');
    }
    try {
      return {
        raw: JSON.parse(message.content),
        usage: payload.usage
          ? { inputTokens: payload.usage.prompt_tokens ?? 0, outputTokens: payload.usage.completion_tokens ?? 0 }
          : undefined,
      };
    } catch {
      throw new AiIntakeError('AI_MALFORMED_RESPONSE', 502, 'The AI intake service returned an invalid response.');
    }
  }
}
