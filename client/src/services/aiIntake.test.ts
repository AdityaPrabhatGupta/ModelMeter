import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiIntakeClientError, parseRetryGuidance, parseWorkloadDescription } from './aiIntake';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('AI intake API client', () => {
  it('submits the backend request contract', async () => { const payload = { workloads: [], warnings: [] }; vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(payload), { status: 200 }))); await expect(parseWorkloadDescription('Describe this workload')).resolves.toEqual(payload); expect(fetch).toHaveBeenCalledWith('http://localhost:5000/api/ai/parse-workload', expect.objectContaining({ method: 'POST' })); });
  it('targets /api/ai/parse-workload when VITE_API_URL is set to the Render origin without /api or with /api/', async () => {
    const payload = { workloads: [], warnings: [] };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(payload), { status: 200 })));
    vi.stubEnv('VITE_API_URL', 'https://modelmeter.onrender.com');
    await parseWorkloadDescription('Describe this workload');
    expect(fetch).toHaveBeenLastCalledWith('https://modelmeter.onrender.com/api/ai/parse-workload', expect.objectContaining({ method: 'POST' }));

    vi.stubEnv('VITE_API_URL', 'https://modelmeter.onrender.com/api/');
    await parseWorkloadDescription('Describe this workload');
    expect(fetch).toHaveBeenLastCalledWith('https://modelmeter.onrender.com/api/ai/parse-workload', expect.objectContaining({ method: 'POST' }));
  });
  it('preserves backend status, safe codes, and structured retry guidance', async () => {
    const retry = {
      retryAfterSeconds: 45,
      retryAt: '2026-12-18T11:00:45.000Z',
      retryReason: 'provider_rate_limit',
    };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              code: 'AI_PROVIDER_RATE_LIMITED',
              message: 'The AI intake provider is temporarily rate limited.',
              retry,
            },
          }),
          { status: 429 },
        ),
      ),
    );
    await expect(parseWorkloadDescription('test')).rejects.toMatchObject({
      status: 429,
      code: 'AI_PROVIDER_RATE_LIMITED',
      retry,
    });
  });

  it('ignores malformed retry metadata gracefully', async () => {
    expect(parseRetryGuidance({ retryAfterSeconds: 'soon', retryAt: 'invalid-date', retryReason: 'other' })).toBeUndefined();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              code: 'AI_PROVIDER_RATE_LIMITED',
              message: 'The AI intake provider is temporarily rate limited.',
              retry: { retryAfterSeconds: -5, retryAt: 'not-a-date' },
            },
          }),
          { status: 429 },
        ),
      ),
    );
    await expect(parseWorkloadDescription('test')).rejects.toMatchObject({
      status: 429,
      code: 'AI_PROVIDER_RATE_LIMITED',
      retry: undefined,
    });
  });

  it('returns a clear network failure', async () => { vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline'))); await expect(parseWorkloadDescription('test')).rejects.toBeInstanceOf(AiIntakeClientError); });
});
