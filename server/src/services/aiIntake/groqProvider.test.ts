import { afterEach, describe, expect, it, vi } from 'vitest';
import { GroqWorkloadProvider } from './groqProvider.js';

const provider = () => new GroqWorkloadProvider({ apiKey: 'test-key', model: 'openai/gpt-oss-20b', maxOutputTokens: 3000, timeoutMs: 15_000 });
const extraction = { workloads: [], warnings: [] };
const response = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('GroqWorkloadProvider', () => {
  it('sends the configured model and parses strict structured JSON with usage', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({ choices: [{ message: { content: JSON.stringify(extraction) } }], usage: { prompt_tokens: 120, completion_tokens: 30 } }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(provider().extract('Parse this workload')).resolves.toEqual({ raw: extraction, usage: { inputTokens: 120, outputTokens: 30 } });
    const request = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(request.model).toBe('openai/gpt-oss-20b');
    expect(request.response_format.json_schema.strict).toBe(true);
  });

  it('falls back to JSON mode when strict schema output is rejected', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(response({ error: { message: 'unsupported response format' } }, 400)).mockResolvedValueOnce(response({ choices: [{ message: { content: JSON.stringify(extraction) } }] }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(provider().extract('Parse this workload')).resolves.toMatchObject({ raw: extraction });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string).response_format).toEqual({ type: 'json_object' });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string).messages[0].content).toContain('"workloads"');
  });

  it('maps provider rate limits and authentication failures to safe errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ error: { message: 'limited' } }, 429)));
    await expect(provider().extract('Parse this workload')).rejects.toMatchObject({ code: 'AI_PROVIDER_RATE_LIMITED', status: 429 });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ error: { message: 'bad key' } }, 401)));
    await expect(provider().extract('Parse this workload')).rejects.toMatchObject({ code: 'AI_AUTHENTICATION_FAILED', status: 502 });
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
});
