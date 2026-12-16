import { workloadExtractionSchema } from './extractionSchema.js';
import { AiIntakeLimits } from './limits.js';
import { OpenAiWorkloadProvider } from './openAiProvider.js';
import { AiIntakeError, type AiWorkloadProvider, type WorkloadExtraction } from './types.js';
import { llmBudgetService, LlmBudgetError, type LlmBudgetService } from '../llmBudgetService.js';

export class AiIntakeService {
  constructor(private readonly provider: AiWorkloadProvider = new OpenAiWorkloadProvider(), private readonly legacyLimits?: AiIntakeLimits, private readonly budget?: LlmBudgetService) {}
  async parse(description: string, ip: string): Promise<WorkloadExtraction> {
    this.legacyLimits?.checkRateLimit(ip);
    this.legacyLimits?.ensureSpendAvailable();
    let reservation: { id: string } | undefined;
    try {
      reservation = this.budget ? await this.budget.reserve() : undefined;
      const response = await this.provider.extract(description);
      if (reservation) await this.budget!.settle(reservation.id, response.usage); else this.legacyLimits?.recordUsage(response.usage);
      const parsed = workloadExtractionSchema.safeParse(response.raw);
      if (!parsed.success) throw new AiIntakeError('AI_INVALID_EXTRACTION', 502, 'The AI intake service returned an unusable response.');
      return parsed.data;
    } catch (error) {
      if (reservation) await this.budget!.settle(reservation.id).catch(() => undefined);
      if (error instanceof LlmBudgetError) throw new AiIntakeError(error.code, error.status, error.message);
      throw error;
    }
  }
}
export const aiIntakeService = new AiIntakeService(new OpenAiWorkloadProvider(), undefined, llmBudgetService);
