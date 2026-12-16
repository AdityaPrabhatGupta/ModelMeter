import { describe, expect, it, vi } from 'vitest';
import { shareHtml, shareImageSvg } from '../controllers/reportController.js';
import { ReportsService, type ReportRepository, type StoredReport } from './reportsService.js';
import type { Workload } from './costEngine/index.js';

const workloads: Workload[] = [{ provider: 'openai', model: 'gpt-6.3-astra', monthlyRequests: 1000, averageInputTokens: 100, averageOutputTokens: 20, taskType: 'chat', qualityRequirement: 'good-enough', repeatedPrefixPercentage: 0, batchEligiblePercentage: 0 }];
describe('ReportsService', () => {
  it('creates an opaque immutable snapshot and only exposes public fields', async () => { let saved: StoredReport | undefined; const repository: ReportRepository = { create: vi.fn(async value => { const stored = { ...value, createdAt: new Date('2026-12-15T00:00:00.000Z') } as StoredReport; saved = stored; return stored; }), findByShareId: vi.fn(async () => saved ?? null) }; const service = new ReportsService(repository); const created = await service.save(workloads); expect(created.shareId).toMatch(/^rpt_[A-Za-z0-9_-]{32}$/); expect(created.analysis.currentMonthlyCost).toBeGreaterThan(0); expect(created.pricingSnapshot[0]?.id).toBe('gpt-6.3-astra'); const read = await service.getPublic(created.shareId); expect(read).toEqual(created); expect(read).not.toHaveProperty('publicId'); expect(read).not.toHaveProperty('_id'); });
  it('renders social metadata and SVG from saved values only', async () => { const repository: ReportRepository = { create: vi.fn(async value => ({ ...value, createdAt: new Date('2026-12-15T00:00:00.000Z') })), findByShareId: vi.fn() }; const report = await new ReportsService(repository).save(workloads); const html = shareHtml(report); expect(html).toContain('og:title'); expect(html).toContain('twitter:card'); expect(html).toContain(report.shareId); expect(shareImageSvg(report)).toContain('Estimated monthly savings'); });
});
