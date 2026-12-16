import { createHash } from 'node:crypto';
import { env } from '../config/env.js';
import { RateLimitWindow } from '../models/RateLimitWindow.js';

export const stableIpKey = (scope: string, ip: string): string => createHash('sha256').update(`${env.RATE_LIMIT_KEY_SALT}:${scope}:${ip}`).digest('hex');
export async function consumeRateLimit(scope: string, ip: string, limit: number, windowMs: number, now = new Date()): Promise<boolean> { if (!env.MONGODB_URI || !env.RATE_LIMIT_KEY_SALT) throw new Error('Shared rate limiting is unavailable.'); const windowStart = new Date(Math.floor(now.getTime() / windowMs) * windowMs); const expiresAt = new Date(windowStart.getTime() + windowMs * 2); const query = () => RateLimitWindow.findOneAndUpdate({ key: stableIpKey(scope, ip), windowStart }, { $inc: { count: 1 }, $setOnInsert: { expiresAt } }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean().exec(); try { const result = await query(); return result.count <= limit; } catch (error: unknown) { if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) { const result = await query(); return result.count <= limit; } throw error; } }
