import { workloadExtractionSchema } from './extractionSchema.js';
import { GroqWorkloadProvider } from './groqProvider.js';
import { AiIntakeError, type AiWorkloadProvider, type ProviderUsage, type WorkloadExtraction } from './types.js';
import { groqQuotaService, GroqQuotaError } from '../groqQuotaService.js';

interface QuotaService {
  reserve(): Promise<{ id: string }>;
  settle(id: string, usage?: ProviderUsage): Promise<void>;
}

/**
 * Coordinates single-reservation quota accounting, AI workload extraction, and Zod contract validation.
 */
export class AiIntakeService {
  constructor(
    private readonly provider: AiWorkloadProvider = new GroqWorkloadProvider(),
    private readonly quota?: QuotaService,
  ) {}

  async parse(description: string, _ip: string): Promise<WorkloadExtraction> {
    let reservation: { id: string } | undefined;
    let settled = false;
    try {
      reservation = this.quota ? await this.quota.reserve() : undefined;
      const response = await this.provider.extract(description);
      if (reservation) {
        await this.quota!.settle(reservation.id, response.usage);
        settled = true;
      }
      const parsed = workloadExtractionSchema.safeParse(response.raw);
      if (!parsed.success) {
        console.warn('Groq extraction failed contract validation', {
          issues: parsed.error.issues.map((issue) => ({ path: issue.path.join('.'), code: issue.code })),
        });
        throw new AiIntakeError('AI_INVALID_EXTRACTION', 502, 'The AI intake service returned an unusable response.');
      }
      return parsed.data;
    } catch (error) {
      if (reservation && !settled) {
        await this.quota!.settle(reservation.id).catch(() => undefined);
      }
      if (error instanceof GroqQuotaError) throw new AiIntakeError(error.code, error.status, error.message, error.retry);
      throw error;
    }
  }
}

export const aiIntakeService = new AiIntakeService(new GroqWorkloadProvider(), groqQuotaService);
