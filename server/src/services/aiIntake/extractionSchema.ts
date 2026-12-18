import { z } from 'zod';

const provider = z.enum(['openai', 'anthropic', 'google-gemini', 'mistral', 'deepseek', 'groq']);
const task = z.enum(['chat', 'classification', 'summarisation', 'code-generation', 'rag', 'agentic']);
const quality = z.enum(['frontier', 'good-enough', 'cheapest']);

export const extractionFields = [
  'provider',
  'model',
  'monthlyRequests',
  'averageInputTokens',
  'averageOutputTokens',
  'taskType',
  'qualityRequirement',
  'repeatedPrefixPercentage',
  'batchEligiblePercentage',
] as const;

type ExtractionField = (typeof extractionFields)[number];

const source = z.enum(['explicit', 'inferred', 'missing']);
const fieldSources = z
  .object(
    Object.fromEntries(extractionFields.map((field) => [field, source])) as Record<ExtractionField, typeof source>,
  )
  .strict();

export const extractedWorkloadSchema = z
  .object({
    provider: provider.nullable(),
    model: z.string().min(1).nullable(),
    monthlyRequests: z.number().finite().nonnegative().nullable(),
    averageInputTokens: z.number().finite().nonnegative().nullable(),
    averageOutputTokens: z.number().finite().nonnegative().nullable(),
    taskType: task.nullable(),
    qualityRequirement: quality.nullable(),
    repeatedPrefixPercentage: z.number().finite().min(0).max(100).nullable(),
    batchEligiblePercentage: z.number().finite().min(0).max(100).nullable(),
    fieldSources,
    missingFields: z.array(z.enum(extractionFields)),
    warnings: z.array(z.string().min(1)).max(20),
    clarificationQuestions: z.array(z.string().min(1)).max(10),
  })
  .strict();

export const workloadExtractionSchema = z
  .object({
    workloads: z.array(extractedWorkloadSchema).min(1).max(20),
    warnings: z.array(z.string().min(1)).max(20),
  })
  .strict();

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const cleanStringList = (value: unknown, max: number): string[] => {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .slice(0, max);
};

const PROVIDER_ALIASES: Record<string, z.infer<typeof provider>> = {
  openai: 'openai',
  anthropic: 'anthropic',
  'google-gemini': 'google-gemini',
  'google gemini': 'google-gemini',
  google_gemini: 'google-gemini',
  mistral: 'mistral',
  deepseek: 'deepseek',
  groq: 'groq',
};

const TASK_ALIASES: Record<string, z.infer<typeof task>> = {
  chat: 'chat',
  classification: 'classification',
  'classification/extraction': 'classification',
  extraction: 'classification',
  summarisation: 'summarisation',
  summarization: 'summarisation',
  'document-summarisation': 'summarisation',
  'document-summarization': 'summarisation',
  'code-generation': 'code-generation',
  code: 'code-generation',
  coding: 'code-generation',
  rag: 'rag',
  'rag/q&a': 'rag',
  'q&a': 'rag',
  qa: 'rag',
  agentic: 'agentic',
  'agentic/multi-step': 'agentic',
  'multi-step': 'agentic',
};

const QUALITY_ALIASES: Record<string, z.infer<typeof quality>> = {
  frontier: 'frontier',
  'must-stay-frontier': 'frontier',
  'good-enough': 'good-enough',
  'good-enough-is-fine': 'good-enough',
  cheapest: 'cheapest',
  'cheapest-that-works': 'cheapest',
};

const normalizeProviderValue = (value: unknown): unknown => {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  return PROVIDER_ALIASES[lower] ?? lower;
};

const normalizeTaskValue = (value: unknown): unknown => {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const slug = trimmed.toLowerCase().replace(/[\s_]+/g, '-');
  return TASK_ALIASES[slug] ?? TASK_ALIASES[trimmed.toLowerCase()] ?? slug;
};

const normalizeQualityValue = (value: unknown): unknown => {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const slug = trimmed.toLowerCase().replace(/[\s_]+/g, '-');
  return QUALITY_ALIASES[slug] ?? slug;
};

const normalizeModelValue = (value: unknown): unknown => {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const normalizeNullableNumber = (value: unknown): unknown => {
  if (value === undefined || value === null) return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  return value;
};

const buildEmptyWorkload = (warnings: string[]): Record<string, unknown> => ({
  provider: null,
  model: null,
  monthlyRequests: null,
  averageInputTokens: null,
  averageOutputTokens: null,
  taskType: null,
  qualityRequirement: null,
  repeatedPrefixPercentage: null,
  batchEligiblePercentage: null,
  fieldSources: Object.fromEntries(extractionFields.map((field) => [field, 'missing'])),
  missingFields: [...extractionFields],
  warnings: warnings.length > 0 ? warnings : ['Description did not include specific model or usage details.'],
  clarificationQuestions: [
    'Which provider and model do you use, and approximately how many monthly requests and input/output tokens does it handle?',
  ],
});

const normalizeWorkload = (raw: unknown): unknown => {
  if (!isRecord(raw)) return raw;

  const normalizedValues: Record<ExtractionField, unknown> = {
    provider: normalizeProviderValue(raw.provider),
    model: normalizeModelValue(raw.model),
    monthlyRequests: normalizeNullableNumber(raw.monthlyRequests),
    averageInputTokens: normalizeNullableNumber(raw.averageInputTokens),
    averageOutputTokens: normalizeNullableNumber(raw.averageOutputTokens),
    taskType: normalizeTaskValue(raw.taskType),
    qualityRequirement: normalizeQualityValue(raw.qualityRequirement),
    repeatedPrefixPercentage: normalizeNullableNumber(raw.repeatedPrefixPercentage),
    batchEligiblePercentage: normalizeNullableNumber(raw.batchEligiblePercentage),
  };

  const rawSources = isRecord(raw.fieldSources) ? raw.fieldSources : {};
  const normalizedSources: Record<string, unknown> = {};
  for (const field of extractionFields) {
    const rawSource = rawSources[field];
    const normalizedSource = typeof rawSource === 'string' ? rawSource.trim().toLowerCase() : rawSource;
    if (normalizedSource === 'explicit' || normalizedSource === 'inferred' || normalizedSource === 'missing') {
      normalizedSources[field] = normalizedValues[field] === null ? 'missing' : normalizedSource;
    } else if (rawSource === undefined || rawSource === null) {
      normalizedSources[field] = normalizedValues[field] === null ? 'missing' : 'inferred';
    } else {
      normalizedSources[field] = rawSource;
    }
  }

  const validFieldSet = new Set<string>(extractionFields);
  const rawMissing = Array.isArray(raw.missingFields)
    ? raw.missingFields.filter((item): item is ExtractionField => typeof item === 'string' && validFieldSet.has(item))
    : [];
  const derivedMissing = extractionFields.filter(
    (field) => normalizedValues[field] === null || normalizedSources[field] === 'missing',
  );
  const missingFields = Array.from(new Set([...derivedMissing, ...rawMissing]));

  const warnings = cleanStringList(raw.warnings, 20);
  const clarificationQuestions = cleanStringList(raw.clarificationQuestions, 10);
  const allMissing = extractionFields.every((field) => normalizedValues[field] === null);

  if (allMissing && warnings.length === 0) {
    warnings.push('Description did not specify a model or usage volume.');
  }
  if (allMissing && clarificationQuestions.length === 0) {
    clarificationQuestions.push(
      'Which provider, model, monthly request volume, and average token counts apply to this workload?',
    );
  }

  return {
    ...normalizedValues,
    fieldSources: normalizedSources,
    missingFields,
    warnings,
    clarificationQuestions,
  };
};

/**
 * Normalizes harmless provider formatting variations without inventing missing numbers or converting unsupported providers.
 */
export function normalizeExtractionPayload(raw: unknown): unknown {
  if (!isRecord(raw) || !Array.isArray(raw.workloads)) return raw;
  const topWarnings = cleanStringList(raw.warnings, 20);

  if (raw.workloads.length === 0 && Array.isArray(raw.warnings)) {
    return {
      workloads: [buildEmptyWorkload(topWarnings)],
      warnings: topWarnings,
    };
  }

  return {
    workloads: raw.workloads.map(normalizeWorkload),
    warnings: topWarnings,
  };
}

/**
 * Normalizes harmless model output differences and validates against the strict workload extraction schema.
 */
export function parseWorkloadExtraction(raw: unknown) {
  return workloadExtractionSchema.safeParse(normalizeExtractionPayload(raw));
}

export const workloadExtractionJsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['workloads', 'warnings'],
  properties: {
    workloads: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'provider',
          'model',
          'monthlyRequests',
          'averageInputTokens',
          'averageOutputTokens',
          'taskType',
          'qualityRequirement',
          'repeatedPrefixPercentage',
          'batchEligiblePercentage',
          'fieldSources',
          'missingFields',
          'warnings',
          'clarificationQuestions',
        ],
        properties: {
          provider: {
            anyOf: [{ type: 'string', enum: ['openai', 'anthropic', 'google-gemini', 'mistral', 'deepseek', 'groq'] }, { type: 'null' }],
          },
          model: { anyOf: [{ type: 'string' }, { type: 'null' }] },
          monthlyRequests: { anyOf: [{ type: 'number' }, { type: 'null' }] },
          averageInputTokens: { anyOf: [{ type: 'number' }, { type: 'null' }] },
          averageOutputTokens: { anyOf: [{ type: 'number' }, { type: 'null' }] },
          taskType: {
            anyOf: [
              { type: 'string', enum: ['chat', 'classification', 'summarisation', 'code-generation', 'rag', 'agentic'] },
              { type: 'null' },
            ],
          },
          qualityRequirement: {
            anyOf: [{ type: 'string', enum: ['frontier', 'good-enough', 'cheapest'] }, { type: 'null' }],
          },
          repeatedPrefixPercentage: { anyOf: [{ type: 'number' }, { type: 'null' }] },
          batchEligiblePercentage: { anyOf: [{ type: 'number' }, { type: 'null' }] },
          fieldSources: {
            type: 'object',
            additionalProperties: false,
            required: [...extractionFields],
            properties: Object.fromEntries(
              extractionFields.map((field) => [field, { type: 'string', enum: ['explicit', 'inferred', 'missing'] }]),
            ),
          },
          missingFields: { type: 'array', items: { type: 'string', enum: extractionFields } },
          warnings: { type: 'array', items: { type: 'string' } },
          clarificationQuestions: { type: 'array', items: { type: 'string' } },
        },
      },
    },
    warnings: { type: 'array', items: { type: 'string' } },
  },
} as const;
