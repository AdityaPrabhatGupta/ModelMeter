import { describe, expect, it, vi, afterEach } from 'vitest';
import { getPublicReport, saveReport } from './reports';

afterEach(() => vi.restoreAllMocks());
describe('report client', () => {
  it('posts a validated analysis input and receives a share URL', async () => { const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ shareId: 'rpt_abcdefghijklmnopqrstuvwxyz123456', shareUrl: 'http://localhost:5000/reports/rpt_abcdefghijklmnopqrstuvwxyz123456' }), { status: 201 })); const result = await saveReport({ workloads: [] }); expect(result.shareUrl).toContain('/reports/'); expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/reports'), expect.objectContaining({ method: 'POST' })); });
  it('surfaces safe API errors for unavailable public reports', async () => { vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ error: { message: 'This shared report is unavailable.' } }), { status: 404 })); await expect(getPublicReport('missing')).rejects.toThrow('This shared report is unavailable.'); });
});
