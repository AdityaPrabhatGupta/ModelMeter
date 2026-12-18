import mongoose from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { env } from '../config/env.js';
import { GroqDailyQuota } from '../models/GroqDailyQuota.js';
import { GroqQuotaReservation } from '../models/GroqQuotaReservation.js';
import { GroqQuotaService } from './groqQuotaService.js';

const originalEnv = {
  MONGODB_URI: env.MONGODB_URI,
  GROQ_DAILY_REQUEST_LIMIT: env.GROQ_DAILY_REQUEST_LIMIT,
  GROQ_DAILY_TOKEN_LIMIT: env.GROQ_DAILY_TOKEN_LIMIT,
};

afterEach(() => {
  env.MONGODB_URI = originalEnv.MONGODB_URI;
  env.GROQ_DAILY_REQUEST_LIMIT = originalEnv.GROQ_DAILY_REQUEST_LIMIT;
  env.GROQ_DAILY_TOKEN_LIMIT = originalEnv.GROQ_DAILY_TOKEN_LIMIT;
  vi.restoreAllMocks();
});

describe('GroqQuotaService daily quota exhaustion', () => {
  it('returns the next UTC midnight reset timestamp when daily quota is exhausted', async () => {
    env.MONGODB_URI = 'mongodb://localhost:27017/modelmeter-test';
    env.GROQ_DAILY_REQUEST_LIMIT = 20;
    env.GROQ_DAILY_TOKEN_LIMIT = 100_000;

    vi.spyOn(GroqQuotaReservation, 'find').mockReturnValue({
      select: () => ({ lean: () => ({ exec: vi.fn().mockResolvedValue([]) }) }),
    } as never);

    const session = {
      withTransaction: vi.fn(async (callback: () => Promise<void>) => callback()),
      endSession: vi.fn().mockResolvedValue(undefined),
    };
    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session as never);
    vi.spyOn(GroqDailyQuota, 'updateOne').mockResolvedValue({} as never);
    vi.spyOn(GroqDailyQuota, 'findOneAndUpdate').mockReturnValue({
      exec: vi.fn().mockResolvedValue(null),
    } as never);

    const now = new Date('2026-12-18T22:30:00.000Z');
    await expect(new GroqQuotaService().reserve(now)).rejects.toMatchObject({
      code: 'AI_DAILY_QUOTA_REACHED',
      status: 429,
      retry: {
        retryAfterSeconds: 5400,
        retryAt: '2026-12-19T00:00:00.000Z',
        retryReason: 'daily_quota_exhausted',
      },
    });
  });
});
