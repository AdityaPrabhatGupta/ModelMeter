import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
if (process.env.NODE_ENV !== 'test') dotenv.config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)) });

const DEV_CLIENT_URL = 'http://localhost:5173';
const PROD_CLIENT_URL = 'https://model-meter-eight.vercel.app';

/**
 * Normalizes a URL string to its canonical origin without trailing slashes.
 */
export function normalizeOrigin(value: string): string {
  return new URL(value.trim()).origin;
}

const optionalTrimmedUrl = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim() || undefined : value),
  z.string().url().optional(),
);

const optionalTrimmedString = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim() || undefined : value),
  z.string().min(1).optional(),
);

const schema = z.object({ NODE_ENV: z.enum(['development', 'test', 'production']).default('development'), PORT: z.coerce.number().int().positive().default(5000), CLIENT_URL: optionalTrimmedUrl, PUBLIC_API_URL: z.string().trim().url().transform((value) => value.replace(/\/+$/, '')).default('http://localhost:5000'), MONGODB_URI: z.string().min(1).optional(), RATE_LIMIT_KEY_SALT: z.string().min(16).optional(), AI_PROVIDER: z.enum(['groq']).default('groq'), GROQ_API_KEY: z.string().min(1).optional(), GROQ_MODEL: z.string().min(1).default('openai/gpt-oss-20b'), GROQ_FALLBACK_MODEL: optionalTrimmedString, GROQ_DAILY_REQUEST_LIMIT: z.coerce.number().int().positive().optional(), GROQ_DAILY_TOKEN_LIMIT: z.coerce.number().int().positive().optional(), GROQ_MAX_INPUT_TOKENS: z.coerce.number().int().positive().default(10000), LLM_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(60_000).default(15_000), LLM_RETRY_ESTIMATE_SECONDS: z.coerce.number().int().positive().max(300).default(30), AI_INTAKE_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(100).default(10), LLM_MAX_OUTPUT_TOKENS: z.coerce.number().int().positive().default(1200), LLM_RESERVATION_TTL_MS: z.coerce.number().int().min(60000).default(900000), RESEND_API_KEY: z.string().min(1).optional(), EMAIL_FROM: z.string().email().optional(), EMAIL_NOTIFICATION_TO: z.string().email().optional(), LEAD_RATE_LIMIT_PER_HOUR: z.coerce.number().int().min(1).max(100).default(5), REPORT_RATE_LIMIT_PER_HOUR: z.coerce.number().int().min(1).max(100).default(20) }).superRefine((value, context) => { if (value.GROQ_API_KEY && (!value.GROQ_DAILY_REQUEST_LIMIT || !value.GROQ_DAILY_TOKEN_LIMIT)) context.addIssue({ code: z.ZodIssueCode.custom, message: 'GROQ_DAILY_REQUEST_LIMIT and GROQ_DAILY_TOKEN_LIMIT are required when GROQ_API_KEY is configured.' }); }).transform((value) => ({
  ...value,
  CLIENT_URL: normalizeOrigin(value.CLIENT_URL ?? (value.NODE_ENV === 'production' ? PROD_CLIENT_URL : DEV_CLIENT_URL)),
}));

export function parseEnv(raw: NodeJS.ProcessEnv = process.env) {
  return schema.parse(raw);
}

export const env = parseEnv();
