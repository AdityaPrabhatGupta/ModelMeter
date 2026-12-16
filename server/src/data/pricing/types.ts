export type Provider = 'openai' | 'anthropic' | 'google-gemini' | 'mistral' | 'deepseek' | 'groq';
export type Price = number | null;
export interface ModelPrice { id: string; provider: Provider; displayName: string; tier: 'flagship' | 'mid' | 'small'; inputPerMillion: Price; outputPerMillion: Price; cacheWritePerMillion: Price; cacheReadPerMillion: Price; batchInputPerMillion: Price; batchOutputPerMillion: Price; contextWindow: number | null; pricingUrl: string; verifiedAt: string; unavailableReason?: string; }
