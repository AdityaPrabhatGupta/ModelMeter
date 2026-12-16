import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiIntakeClientError, parseWorkloadDescription } from './aiIntake';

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
  it('preserves backend status and safe codes', async () => { vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 'AI_NOT_CONFIGURED', message: 'AI workload intake is not configured.' } }), { status: 503 }))); await expect(parseWorkloadDescription('test')).rejects.toMatchObject({ status: 503, code: 'AI_NOT_CONFIGURED' }); });
  it('returns a clear network failure', async () => { vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline'))); await expect(parseWorkloadDescription('test')).rejects.toBeInstanceOf(AiIntakeClientError); });
});
