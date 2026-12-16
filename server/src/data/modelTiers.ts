import type { Provider } from './pricing/types.js';
export type TaskType = 'chat' | 'classification' | 'summarisation' | 'code-generation' | 'rag' | 'agentic';
export type QualityRequirement = 'frontier' | 'good-enough' | 'cheapest';
export interface TierPlacement { provider: Provider; model: string; tasks: readonly TaskType[]; qualities: readonly QualityRequirement[]; evidenceUrl: string; }
const allTasks: TaskType[] = ['chat', 'classification', 'summarisation', 'code-generation', 'rag', 'agentic'];
export const tierPlacements: readonly TierPlacement[] = [
  { provider: 'openai', model: 'gpt-6.3-astra', tasks: allTasks, qualities: ['frontier', 'good-enough', 'cheapest'], evidenceUrl: 'https://developers.openai.com/api/docs/models' },
  { provider: 'openai', model: 'gpt-6.1-terra', tasks: allTasks, qualities: ['good-enough', 'cheapest'], evidenceUrl: 'https://developers.openai.com/api/docs/models' },
  { provider: 'openai', model: 'gpt-6-luna', tasks: ['chat', 'classification', 'summarisation', 'rag'], qualities: ['cheapest'], evidenceUrl: 'https://developers.openai.com/api/docs/models' },
  { provider: 'anthropic', model: 'claude-opus-4-1', tasks: allTasks, qualities: ['frontier', 'good-enough', 'cheapest'], evidenceUrl: 'https://docs.anthropic.com/en/docs/about-claude/models/overview' },
  { provider: 'anthropic', model: 'claude-sonnet-4', tasks: allTasks, qualities: ['good-enough', 'cheapest'], evidenceUrl: 'https://docs.anthropic.com/en/docs/about-claude/models/overview' },
  { provider: 'anthropic', model: 'claude-3-5-haiku', tasks: ['chat', 'classification', 'summarisation', 'rag'], qualities: ['cheapest'], evidenceUrl: 'https://docs.anthropic.com/en/docs/about-claude/models/overview' },
  { provider: 'google-gemini', model: 'gemini-2.5-pro', tasks: allTasks, qualities: ['frontier', 'good-enough', 'cheapest'], evidenceUrl: 'https://ai.google.dev/gemini-api/docs/models' },
  { provider: 'google-gemini', model: 'gemini-2.5-flash', tasks: allTasks, qualities: ['good-enough', 'cheapest'], evidenceUrl: 'https://ai.google.dev/gemini-api/docs/models' },
  { provider: 'google-gemini', model: 'gemini-2.5-flash-lite', tasks: ['chat', 'classification', 'summarisation', 'rag'], qualities: ['cheapest'], evidenceUrl: 'https://ai.google.dev/gemini-api/docs/models' },
  { provider: 'mistral', model: 'mistral-large-4', tasks: allTasks, qualities: ['frontier', 'good-enough', 'cheapest'], evidenceUrl: 'https://docs.mistral.ai/getting-started/models/' },
  { provider: 'mistral', model: 'mistral-small-4', tasks: ['chat', 'classification', 'summarisation', 'rag', 'code-generation'], qualities: ['good-enough', 'cheapest'], evidenceUrl: 'https://docs.mistral.ai/getting-started/models/' },
  { provider: 'mistral', model: 'ministral-3b', tasks: ['classification', 'summarisation'], qualities: ['cheapest'], evidenceUrl: 'https://docs.mistral.ai/getting-started/models/' },
  { provider: 'deepseek', model: 'deepseek-v4-pro', tasks: allTasks, qualities: ['frontier', 'good-enough', 'cheapest'], evidenceUrl: 'https://api-docs.deepseek.com/quick_start/pricing/' },
  { provider: 'deepseek', model: 'deepseek-flash', tasks: allTasks, qualities: ['good-enough', 'cheapest'], evidenceUrl: 'https://api-docs.deepseek.com/quick_start/pricing/' },
  { provider: 'deepseek', model: 'deepseek-flash-off-peak', tasks: ['chat', 'classification', 'summarisation', 'rag'], qualities: ['cheapest'], evidenceUrl: 'https://api-docs.deepseek.com/quick_start/pricing/' },
  { provider: 'groq', model: 'openai/gpt-oss-120b', tasks: allTasks, qualities: ['good-enough', 'cheapest'], evidenceUrl: 'https://console.groq.com/docs/models' },
  { provider: 'groq', model: 'openai/gpt-oss-20b', tasks: ['chat', 'classification', 'summarisation', 'rag'], qualities: ['cheapest'], evidenceUrl: 'https://console.groq.com/docs/models' }
];
