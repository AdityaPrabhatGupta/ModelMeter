import type { Provider, QualityRequirement, TaskType } from './costAnalysis';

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
  fieldSources: Record<ExtractedField, 'explicit' | 'inferred' | 'missing'>;
  missingFields: ExtractedField[];
  warnings: string[];
  clarificationQuestions: string[];
}

export interface AiIntakeResult {
  workloads: ExtractedWorkload[];
  warnings: string[];
}

export type RetryReason =
  | 'provider_rate_limit'
  | 'provider_rate_limit_estimated'
  | 'daily_quota_exhausted';

export interface RetryGuidance {
  retryAfterSeconds?: number;
  retryAt?: string;
  retryReason?: RetryReason;
}
