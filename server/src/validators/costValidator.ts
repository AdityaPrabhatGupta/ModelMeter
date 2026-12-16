import { z } from 'zod';
const provider = z.enum(['openai', 'anthropic', 'google-gemini', 'mistral', 'deepseek', 'groq']);
const task = z.enum(['chat', 'classification', 'summarisation', 'code-generation', 'rag', 'agentic']);
const quality = z.enum(['frontier', 'good-enough', 'cheapest']);
export const analyzeCostSchema = z.object({ workloads: z.array(z.object({ provider, model: z.string().min(1), monthlyRequests: z.number().nonnegative(), averageInputTokens: z.number().nonnegative(), averageOutputTokens: z.number().nonnegative(), taskType: task, qualityRequirement: quality, repeatedPrefixPercentage: z.number().min(0).max(100), batchEligiblePercentage: z.number().min(0).max(100) })).min(1), routingEasyTrafficShare: z.number().min(0).max(1).optional() });
