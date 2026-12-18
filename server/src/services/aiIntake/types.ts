import type { Provider } from '../../data/pricing/types.js';
import type { QualityRequirement, TaskType } from '../../data/modelTiers.js';

export type ExtractedField =
  | 'provider'
  | 'model'
  | 'monthlyRequests'
  | 'averageInputTokens'
  | 'averageOutputTokens'
  | 'taskType'
  | 'qualityRequirement'
  | 'repeatedPrefixPercentage'
  | 'batchEligiblePercentage';

export type FieldSource = 'explicit' | 'inferred' | 'missing';

export interface ExtractedWorkload {
  provider: Provider | null;
  model: string | null;
  monthlyRequests: number | null;
  averageInputTokens: number | null;
  averageOutputTokens: number | null;
  taskType: TaskType | null;
  qualityRequirement: QualityRequirement | null;
  repeatedPrefixPercentage: number | null;
  batchEligiblePercentage: number | null;
  fieldSources: Record<ExtractedField, FieldSource>;
  missingFields: ExtractedField[];
  warnings: string[];
  clarificationQuestions: string[];
}

export interface WorkloadExtraction {
  workloads: ExtractedWorkload[];
  warnings: string[];
}

export interface ProviderUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface AiWorkloadProvider {
  extract(description: string): Promise<{ raw: unknown; usage?: ProviderUsage }>;
}

export type RetryReason =
  | 'provider_rate_limit'
  | 'provider_rate_limit_estimated'
  | 'daily_quota_exhausted';

export interface RetryGuidance {
  retryAfterSeconds: number;
  retryAt: string;
  retryReason: RetryReason;
}

export class AiIntakeError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    message: string,
    public readonly retry?: RetryGuidance,
  ) {
    super(message);
  }
}
