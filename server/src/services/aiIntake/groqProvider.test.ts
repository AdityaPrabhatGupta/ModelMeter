import { afterEach, describe, expect, it, vi } from 'vitest';
import { GroqWorkloadProvider, parseRetryAfterMs, type GroqProviderConfig } from './groqProvider.js';

const FIXED_NOW = Date.parse('2026-12-18T11:00:00.000Z');

const baseConfig = (overrides: Partial<GroqProviderConfig> = {}): GroqProviderConfig => ({
  apiKey: 'secret-test-key',
  model: 'openai/gpt-oss-20b',
  maxOutputTokens: 1200,
  timeoutMs: 15_000,
  defaultRetryDelayMs: 10,
  maxRetryWaitMs: 3_000,
  retryEstimateSeconds: 30,
  sleep: vi.fn().mockResolvedValue(undefined),
  now: () => FIXED_NOW,
  ...overrides,
});

const provider = (overrides: Partial<GroqProviderConfig> = {}) => new GroqWorkloadProvider(baseConfig(overrides));
const extraction = { workloads: [], warnings: [] };
const response = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('GroqWorkloadProvider', () => {
  it('sends the configured model and parses strict structured JSON with usage', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        response({ choices: [{ message: { content: JSON.stringify(extraction) } }], usage: { prompt_tokens: 120, completion_tokens: 30 } }),
      );
    vi.stubGlobal('fetch', fetchMock);
    await expect(provider().extract('Parse this workload')).resolves.toEqual({
      raw: extraction,
      usage: { inputTokens: 120, outputTokens: 30 },
    });
    const request = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(request.model).toBe('openai/gpt-oss-20b');
    expect(request.max_completion_tokens).toBe(1200);
    expect(request.response_format.json_schema.strict).toBe(true);
  });

  it('falls back to JSON mode when strict schema output is rejected', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response({ error: { message: 'unsupported response format' } }, 400))
      .mockResolvedValueOnce(response({ choices: [{ message: { content: JSON.stringify(extraction) } }] }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(provider().extract('Parse this workload')).resolves.toMatchObject({ raw: extraction });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string).response_format).toEqual({ type: 'json_object' });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string).messages[0].content).toContain('"workloads"');
  });

  it('retries a transient 429 once and succeeds', async () => {
    const sleep = vi.fn().mockResolvedValue(undefined);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response({ error: { code: 'rate_limit_exceeded', message: 'TPM limit reached' } }, 429))
      .mockResolvedValueOnce(
        response({ choices: [{ message: { content: JSON.stringify(extraction) } }], usage: { prompt_tokens: 90, completion_tokens: 25 } }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(provider({ sleep, defaultRetryDelayMs: 250 }).extract('Parse this workload')).resolves.toEqual({
      raw: extraction,
      usage: { inputTokens: 90, outputTokens: 25 },
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(sleep).toHaveBeenCalledWith(250);
  });

  it('respects Retry-After within the conservative max wait and skips oversized Retry-After', async () => {
    const shortSleep = vi.fn().mockResolvedValue(undefined);
    const shortFetch = vi
      .fn()
      .mockResolvedValueOnce(response({ error: { message: 'limited' } }, 429, { 'retry-after': '1.5' }))
      .mockResolvedValueOnce(response({ choices: [{ message: { content: JSON.stringify(extraction) } }] }));
    vi.stubGlobal('fetch', shortFetch);

    await expect(provider({ sleep: shortSleep, maxRetryWaitMs: 3_000 }).extract('Parse this workload')).resolves.toEqual({
      raw: extraction,
      usage: undefined,
    });
    expect(shortSleep).toHaveBeenCalledWith(1_500);
    expect(shortFetch).toHaveBeenCalledTimes(2);

    const longSleep = vi.fn().mockResolvedValue(undefined);
    const longFetch = vi.fn().mockResolvedValueOnce(response({ error: { message: 'daily limit' } }, 429, { 'retry-after': '60' }));
    vi.stubGlobal('fetch', longFetch);

    await expect(provider({ sleep: longSleep, maxRetryWaitMs: 3_000 }).extract('Parse this workload')).rejects.toMatchObject({
      code: 'AI_PROVIDER_RATE_LIMITED',
      status: 429,
      retry: {
        retryAfterSeconds: 60,
        retryAt: '2026-12-18T11:01:00.000Z',
        retryReason: 'provider_rate_limit',
      },
    });
    expect(longSleep).not.toHaveBeenCalled();
    expect(longFetch).toHaveBeenCalledTimes(1);
  });

  it('preserves Retry-After HTTP dates and uses a conservative estimate when Retry-After is missing', async () => {
    const httpDateFetch = vi
      .fn()
      .mockResolvedValueOnce(
        response({ error: { message: 'rate limited' } }, 429, { 'retry-after': 'Fri, 18 Dec 2026 11:00:45 GMT' }),
      );
    vi.stubGlobal('fetch', httpDateFetch);

    await expect(provider().extract('Parse this workload')).rejects.toMatchObject({
      code: 'AI_PROVIDER_RATE_LIMITED',
      status: 429,
      retry: {
        retryAfterSeconds: 45,
        retryAt: '2026-12-18T11:00:45.000Z',
        retryReason: 'provider_rate_limit',
      },
    });

    const missingHeaderFetch = vi.fn().mockImplementation(async () => response({ error: { message: 'rate limited' } }, 429));
    vi.stubGlobal('fetch', missingHeaderFetch);

    await expect(provider({ retryEstimateSeconds: 25 }).extract('Parse this workload')).rejects.toMatchObject({
      code: 'AI_PROVIDER_RATE_LIMITED',
      status: 429,
      retry: {
        retryAfterSeconds: 25,
        retryAt: '2026-12-18T11:00:25.000Z',
        retryReason: 'provider_rate_limit_estimated',
      },
    });
  });

  it('enforces the single retry limit on repeated 429 responses and does not retry unrelated 4xx or transport errors', async () => {
    const sleep = vi.fn().mockResolvedValue(undefined);
    const rateLimitedFetch = vi.fn().mockImplementation(async () => response({ error: { message: 'limited' } }, 429));
    vi.stubGlobal('fetch', rateLimitedFetch);

    await expect(provider({ sleep }).extract('Parse this workload')).rejects.toMatchObject({
      code: 'AI_PROVIDER_RATE_LIMITED',
      status: 429,
    });
    expect(rateLimitedFetch).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledTimes(1);

    const authFetch = vi.fn().mockResolvedValue(response({ error: { message: 'bad key' } }, 401));
    vi.stubGlobal('fetch', authFetch);
    await expect(provider().extract('Parse this workload')).rejects.toMatchObject({
      code: 'AI_AUTHENTICATION_FAILED',
      status: 502,
    });
    expect(authFetch).toHaveBeenCalledTimes(1);

    const serverErrorFetch = vi.fn().mockResolvedValue(response({ error: { message: 'unprocessable' } }, 422));
    vi.stubGlobal('fetch', serverErrorFetch);
    await expect(provider().extract('Parse this workload')).rejects.toMatchObject({
      code: 'AI_PROVIDER_ERROR',
      status: 502,
    });
    expect(serverErrorFetch).toHaveBeenCalledTimes(1);
  });

  it('falls back to GROQ_FALLBACK_MODEL only after primary rate limit and records which model succeeded', async () => {
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const sleep = vi.fn().mockResolvedValue(undefined);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response({ error: { message: 'primary limited' } }, 429))
      .mockResolvedValueOnce(response({ error: { message: 'primary still limited' } }, 429))
      .mockResolvedValueOnce(response({ error: { message: 'strict unsupported' } }, 400))
      .mockResolvedValueOnce(
        response({ choices: [{ message: { content: JSON.stringify(extraction) } }], usage: { prompt_tokens: 150, completion_tokens: 45 } }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(provider({ fallbackModel: 'llama-3.3-70b-versatile', sleep }).extract('Parse this workload')).resolves.toEqual({
      raw: extraction,
      usage: { inputTokens: 150, outputTokens: 45 },
    });

    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string).model).toBe('openai/gpt-oss-20b');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string).model).toBe('openai/gpt-oss-20b');
    expect(JSON.parse(fetchMock.mock.calls[2][1].body as string).model).toBe('llama-3.3-70b-versatile');
    expect(JSON.parse(fetchMock.mock.calls[2][1].body as string).response_format.json_schema.strict).toBe(true);
    expect(JSON.parse(fetchMock.mock.calls[3][1].body as string).model).toBe('llama-3.3-70b-versatile');
    expect(JSON.parse(fetchMock.mock.calls[3][1].body as string).response_format).toEqual({ type: 'json_object' });
    expect(infoSpy).toHaveBeenCalledWith('Groq intake extraction succeeded with fallback model', {
      primaryModel: 'openai/gpt-oss-20b',
      model: 'llama-3.3-70b-versatile',
    });

    const authFetch = vi.fn().mockResolvedValue(response({ error: { message: 'bad key' } }, 401));
    vi.stubGlobal('fetch', authFetch);
    await expect(provider({ fallbackModel: 'llama-3.3-70b-versatile' }).extract('Parse this workload')).rejects.toMatchObject({
      code: 'AI_AUTHENTICATION_FAILED',
    });
    expect(authFetch).toHaveBeenCalledTimes(1);
  });

  it('throws AI_PROVIDER_RATE_LIMITED when both primary and fallback models return 429 using latest useful retry info', async () => {
    const sleep = vi.fn().mockResolvedValue(undefined);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response({ error: { message: 'primary limited' } }, 429, { 'retry-after': '45' }))
      .mockResolvedValueOnce(response({ error: { message: 'fallback limited without header' } }, 429));
    vi.stubGlobal('fetch', fetchMock);

    await expect(provider({ fallbackModel: 'llama-3.3-70b-versatile', sleep }).extract('Parse this workload')).rejects.toMatchObject({
      code: 'AI_PROVIDER_RATE_LIMITED',
      status: 429,
      retry: {
        retryAfterSeconds: 45,
        retryAt: '2026-12-18T11:00:45.000Z',
        retryReason: 'provider_rate_limit',
      },
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string).model).toBe('llama-3.3-70b-versatile');

    const fallbackHeaderFetch = vi
      .fn()
      .mockResolvedValueOnce(response({ error: { message: 'primary limited' } }, 429, { 'retry-after': '45' }))
      .mockResolvedValueOnce(response({ error: { message: 'fallback limited' } }, 429, { 'retry-after': '18' }));
    vi.stubGlobal('fetch', fallbackHeaderFetch);

    await expect(provider({ fallbackModel: 'llama-3.3-70b-versatile', sleep }).extract('Parse this workload')).rejects.toMatchObject({
      code: 'AI_PROVIDER_RATE_LIMITED',
      status: 429,
      retry: {
        retryAfterSeconds: 18,
        retryAt: '2026-12-18T11:00:18.000Z',
        retryReason: 'provider_rate_limit',
      },
    });
  });

  it('logs rate-limit diagnostics without leaking API keys or user descriptions', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const secretPrompt = 'CONFIDENTIAL_CUSTOMER_WORKLOAD_TEXT';
    const fetchMock = vi.fn().mockImplementation(async () =>
      response(
        { error: { code: 'rate_limit_exceeded', type: 'tokens', message: 'Limit 8000, Used 7900, Requested 1200' } },
        429,
        {
          'retry-after': '2',
          'x-ratelimit-limit-tokens': '8000',
          'x-ratelimit-remaining-tokens': '100',
          'x-ratelimit-reset-tokens': '2s',
        },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(provider().extract(secretPrompt)).rejects.toMatchObject({ code: 'AI_PROVIDER_RATE_LIMITED' });
    expect(warnSpy).toHaveBeenCalledWith(
      'Groq intake provider rejected request',
      expect.objectContaining({
        status: 429,
        model: 'openai/gpt-oss-20b',
        code: 'rate_limit_exceeded',
        type: 'tokens',
        message: 'Limit 8000, Used 7900, Requested 1200',
        retryAfter: '2',
        rateLimitHeaders: {
          'x-ratelimit-limit-tokens': '8000',
          'x-ratelimit-remaining-tokens': '100',
          'x-ratelimit-reset-tokens': '2s',
        },
      }),
    );
    const serializedLogs = JSON.stringify(warnSpy.mock.calls);
    expect(serializedLogs).not.toContain('secret-test-key');
    expect(serializedLogs).not.toContain(secretPrompt);
  });

  it('rejects malformed output and safely handles a timeout', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ choices: [{ message: { content: '{' } }] })));
    await expect(provider().extract('Parse this workload')).rejects.toMatchObject({ code: 'AI_MALFORMED_RESPONSE' });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('timed out', 'TimeoutError')));
    await expect(provider().extract('Parse this workload')).rejects.toMatchObject({ code: 'AI_TIMEOUT', status: 504 });
  });

  it('does not fabricate token usage when Groq omits it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ choices: [{ message: { content: JSON.stringify(extraction) } }] })));
    await expect(provider().extract('Parse this workload')).resolves.toEqual({ raw: extraction, usage: undefined });
  });

  it('parses Retry-After numeric seconds and HTTP-dates safely', () => {
    expect(parseRetryAfterMs('2.5')).toBe(2500);
    expect(parseRetryAfterMs('0')).toBe(0);
    expect(parseRetryAfterMs('Fri, 18 Dec 2026 10:00:05 GMT', Date.parse('Fri, 18 Dec 2026 10:00:00 GMT'))).toBe(5000);
    expect(parseRetryAfterMs('invalid')).toBeUndefined();
    expect(parseRetryAfterMs(null)).toBeUndefined();
  });
});
