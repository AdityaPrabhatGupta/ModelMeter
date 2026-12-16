import { randomBytes, randomUUID } from 'node:crypto';
import { pricingCatalogue, type ModelPrice } from '../data/pricing/catalogue.js';
import { Report } from '../models/Report.js';
import { analyzeWorkloads, type Analysis, type Workload } from './costEngine/index.js';

export interface CalculationMetadata { engineVersion: string; savedAt: string; assumptions: { routingEasyTrafficShare: number; committedCapacityDiscount: number; committedCapacityLabel: string }; }
export interface StoredReport { publicId: string; shareId: string; createdAt: Date; analysisSnapshot: Analysis; pricingSnapshot: ModelPrice[]; calculationMetadata: CalculationMetadata; }
export interface PublicReport { shareId: string; createdAt: string; analysis: Analysis; pricingSnapshot: ModelPrice[]; calculationMetadata: CalculationMetadata; }
export interface ReportRepository { create(report: Omit<StoredReport, 'createdAt'>): Promise<StoredReport>; findByShareId(shareId: string): Promise<StoredReport | null>; }

class MongooseReportRepository implements ReportRepository {
  async create(report: Omit<StoredReport, 'createdAt'>): Promise<StoredReport> { return (await Report.create(report)).toObject() as unknown as StoredReport; }
  async findByShareId(shareId: string): Promise<StoredReport | null> { return await Report.findOne({ shareId }).lean().exec() as unknown as StoredReport | null; }
}

export class ReportNotFoundError extends Error { constructor() { super('Report not found.'); this.name = 'ReportNotFoundError'; } }
export const makeShareId = (): string => `rpt_${randomBytes(24).toString('base64url')}`;
const usedModels = (analysis: Analysis): ModelPrice[] => { const identifiers = new Set(analysis.lines.flatMap(line => [line.workload.model, line.recommendedModel].filter((id): id is string => Boolean(id)).map(id => `${line.workload.provider}:${id}`))); return pricingCatalogue.filter(model => identifiers.has(`${model.provider}:${model.id}`)).map(model => ({ ...model })); };
export const toPublicReport = (report: StoredReport): PublicReport => ({ shareId: report.shareId, createdAt: report.createdAt.toISOString(), analysis: report.analysisSnapshot, pricingSnapshot: report.pricingSnapshot, calculationMetadata: report.calculationMetadata });

export class ReportsService {
  constructor(private readonly repository: ReportRepository = new MongooseReportRepository()) {}
  async save(workloads: Workload[], routingEasyTrafficShare?: number): Promise<PublicReport> { const analysis = analyzeWorkloads(workloads, { routingEasyTrafficShare }); const savedAt = new Date().toISOString(); const report = await this.repository.create({ publicId: randomUUID(), shareId: makeShareId(), analysisSnapshot: analysis, pricingSnapshot: usedModels(analysis), calculationMetadata: { engineVersion: 'cost-engine-v1', savedAt, assumptions: { routingEasyTrafficShare: analysis.configuration.routingEasyTrafficShare, committedCapacityDiscount: analysis.configuration.committedCapacityDiscount, committedCapacityLabel: '20% Meterline committed-capacity assignment assumption' } } }); return toPublicReport(report); }
  async getPublic(shareId: string): Promise<PublicReport> { const report = await this.repository.findByShareId(shareId); if (!report) throw new ReportNotFoundError(); return toPublicReport(report); }
}

export const reportsService = new ReportsService();
