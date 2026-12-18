import type { AiIntakeResult, RetryGuidance, RetryReason } from '../types/aiIntake';
import { buildApiUrl } from './apiUrl';

const VALID_RETRY_REASONS = new Set<RetryReason>([
  'provider_rate_limit',
  'provider_rate_limit_estimated',
  'daily_quota_exhausted',
]);

/**
 * Safely parses optional retry guidance from an API error payload.
 */
export function parseRetryGuidance(raw: unknown, nowMs: number = Date.now()): RetryGuidance | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const candidate = raw as Record<string, unknown>;
  const rawSeconds = candidate.retryAfterSeconds;
  const rawRetryAt = candidate.retryAt;
  const rawReason = candidate.retryReason;

  const parsedAtMs = typeof rawRetryAt === 'string' ? Date.parse(rawRetryAt) : Number.NaN;
  const retryAt = Number.isFinite(parsedAtMs) ? (rawRetryAt as string) : undefined;
  let retryAfterSeconds =
    typeof rawSeconds === 'number' && Number.isFinite(rawSeconds) && rawSeconds >= 0
      ? Math.ceil(rawSeconds)
      : undefined;

  if (retryAfterSeconds === undefined && retryAt !== undefined) {
    retryAfterSeconds = Math.max(0, Math.ceil((parsedAtMs - nowMs) / 1000));
  }

  if (retryAfterSeconds === undefined && retryAt === undefined) return undefined;

  const retryReason =
    typeof rawReason === 'string' && VALID_RETRY_REASONS.has(rawReason as RetryReason)
      ? (rawReason as RetryReason)
      : undefined;

  return { retryAfterSeconds, retryAt, retryReason };
}

export class AiIntakeClientError extends Error {
  constructor(
    public readonly status?: number,
    public readonly code?: string,
    message = 'AI intake could not parse this description.',
    public readonly retry?: RetryGuidance,
  ) {
    super(message);
    this.name = 'AiIntakeClientError';
  }
}

export async function parseWorkloadDescription(description: string): Promise<AiIntakeResult> {
  let response: Response;
  try {
    response = await fetch(buildApiUrl('/ai/parse-workload'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description }),
    });
  } catch {
    throw new AiIntakeClientError(
      undefined,
      'NETWORK_ERROR',
      'We could not reach the AI intake service. Manual entry is still available.',
    );
  }

  const payload: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const details =
      typeof payload === 'object' && payload !== null && 'error' in payload && typeof payload.error === 'object' && payload.error !== null
        ? (payload.error as Record<string, unknown>)
        : undefined;
    const message =
      details && typeof details.message === 'string' ? details.message : 'AI intake could not parse this description.';
    const code = details && typeof details.code === 'string' ? details.code : undefined;
    const retry = details && 'retry' in details ? parseRetryGuidance(details.retry) : undefined;
    throw new AiIntakeClientError(response.status, code, message, retry);
  }

  return payload as AiIntakeResult;
}
