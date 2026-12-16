import { env } from '../../config/env.js';
import { workloadExtractionJsonSchema } from './extractionSchema.js';
import { workloadExtractionPrompt } from './prompts/workloadExtraction.js';
import { AiIntakeError, type AiWorkloadProvider, type ProviderUsage } from './types.js';
type GroqResponse = { choices?: Array<{ message?: { content?: string | null; refusal?: string | null } }>; usage?: { prompt_tokens?: number; completion_tokens?: number } };
type GroqError = { error?: { code?: string | null; type?: string; message?: string } };
const logFailure = (status: number, model: string, payload: GroqError): void => console.warn('Groq intake provider rejected request', { status, model, code: payload.error?.code, type: payload.error?.type });
export interface GroqProviderConfig { apiKey?: string; model: string; maxOutputTokens: number; timeoutMs: number; }
const defaultConfig = (): GroqProviderConfig => ({ apiKey: env.GROQ_API_KEY, model: env.GROQ_MODEL, maxOutputTokens: env.LLM_MAX_OUTPUT_TOKENS, timeoutMs: env.LLM_TIMEOUT_MS });
export class GroqWorkloadProvider implements AiWorkloadProvider {
  constructor(private readonly config: GroqProviderConfig = defaultConfig()) {}
  async extract(description: string): Promise<{ raw: unknown; usage?: ProviderUsage }> {
    if (!this.config.apiKey) throw new AiIntakeError('AI_NOT_CONFIGURED', 503, 'AI workload intake is not configured.');
    const call = async (strict: boolean): Promise<Response> => fetch('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${this.config.apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: this.config.model, messages: [{ role: 'system', content: strict ? workloadExtractionPrompt : `${workloadExtractionPrompt}\nUse this exact JSON Schema when producing the JSON object: ${JSON.stringify(workloadExtractionJsonSchema)}` }, { role: 'user', content: description }], max_completion_tokens: this.config.maxOutputTokens, response_format: strict ? { type: 'json_schema', json_schema: { name: 'workload_extraction', strict: true, schema: workloadExtractionJsonSchema } } : { type: 'json_object' } }), signal: AbortSignal.timeout(this.config.timeoutMs) });
    let response: Response;
    try {
      response = await call(true);
      if (response.status === 400) { console.info('Groq strict structured output unavailable; retrying JSON mode', { model: this.config.model }); response = await call(false); }
    } catch (error) {
      const timedOut = error instanceof DOMException && error.name === 'TimeoutError';
      console.warn('Groq intake transport failure', { model: this.config.model, kind: timedOut ? 'timeout' : 'network' });
      throw new AiIntakeError(timedOut ? 'AI_TIMEOUT' : 'AI_PROVIDER_UNAVAILABLE', timedOut ? 504 : 503, timedOut ? 'The AI intake service timed out. Please try again.' : 'The AI intake service is temporarily unavailable.');
    }
    if (!response.ok) {
      const payload = await response.json().catch(() => ({})) as GroqError;
      logFailure(response.status, this.config.model, payload);
      if (response.status === 401 || response.status === 403) throw new AiIntakeError('AI_AUTHENTICATION_FAILED', 502, 'The AI intake service is temporarily unavailable.');
      if (response.status === 429) throw new AiIntakeError('AI_PROVIDER_RATE_LIMITED', 429, 'The AI intake provider is temporarily rate limited.');
      throw new AiIntakeError('AI_PROVIDER_ERROR', 502, 'The AI intake service could not process this request.');
    }
    const payload = await response.json() as GroqResponse;
    const message = payload.choices?.[0]?.message;
    if (message?.refusal || !message?.content) throw new AiIntakeError('AI_MALFORMED_RESPONSE', 502, 'The AI intake service returned an incomplete response.');
    try { return { raw: JSON.parse(message.content), usage: payload.usage ? { inputTokens: payload.usage.prompt_tokens ?? 0, outputTokens: payload.usage.completion_tokens ?? 0 } : undefined }; }
    catch { throw new AiIntakeError('AI_MALFORMED_RESPONSE', 502, 'The AI intake service returned an invalid response.'); }
  }
}
