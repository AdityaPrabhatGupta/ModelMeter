import type { Provider } from '../types/costAnalysis';

// Mirrors the server's public, verified pricing catalogue IDs for review-time confirmation.
export const verifiedModels: Readonly<Record<Provider, readonly string[]>> = {
  openai: ['gpt-6.3-astra', 'gpt-6.1-terra', 'gpt-6-luna'], anthropic: ['claude-opus-4-1', 'claude-sonnet-4', 'claude-3-5-haiku'], 'google-gemini': ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'], mistral: ['mistral-large-4', 'mistral-small-4', 'ministral-3b'], deepseek: ['deepseek-v4-pro', 'deepseek-flash', 'deepseek-flash-off-peak'], groq: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'meta-llama/llama-prompt-guard-2-22m']
};
export const isVerifiedModel = (provider: Provider | '', model: string): boolean => provider !== '' && verifiedModels[provider].includes(model);
