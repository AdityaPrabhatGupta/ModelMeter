import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { app, createApp } from './app.js';
import { normalizeOrigin, parseEnv } from './config/env.js';
import { aiIntakeService } from './services/aiIntake/aiIntakeService.js';
import { AiIntakeError } from './services/aiIntake/types.js';
import * as mongoRateLimit from './services/mongoRateLimit.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('API baseline security', () => {
  it('exposes the health check with CORS and security headers', async () => { const response = await request(app).get('/api/health').set('Origin', 'http://localhost:5173'); expect(response.status).toBe(200); expect(response.body).toMatchObject({ status: 'ok', service: 'modelmeter-api' }); expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173'); expect(response.headers['x-content-type-options']).toBe('nosniff'); expect(response.headers['x-frame-options']).toBe('DENY'); });

  it('normalizes CLIENT_URL without trailing slashes and defaults to the Vercel production origin', () => {
    expect(normalizeOrigin('https://model-meter-eight.vercel.app/')).toBe('https://model-meter-eight.vercel.app');
    expect(parseEnv({ NODE_ENV: 'production', CLIENT_URL: 'https://model-meter-eight.vercel.app/' }).CLIENT_URL).toBe(
      'https://model-meter-eight.vercel.app',
    );
    expect(parseEnv({ NODE_ENV: 'production' }).CLIENT_URL).toBe('https://model-meter-eight.vercel.app');
  });

  it('parses optional GROQ_FALLBACK_MODEL and defaults LLM_MAX_OUTPUT_TOKENS to 1200', () => {
    const defaults = parseEnv({ NODE_ENV: 'test' });
    expect(defaults.GROQ_MODEL).toBe('openai/gpt-oss-20b');
    expect(defaults.GROQ_FALLBACK_MODEL).toBeUndefined();
    expect(defaults.LLM_MAX_OUTPUT_TOKENS).toBe(1200);

    expect(parseEnv({ NODE_ENV: 'test', GROQ_FALLBACK_MODEL: '   ' }).GROQ_FALLBACK_MODEL).toBeUndefined();
    expect(parseEnv({ NODE_ENV: 'test', GROQ_FALLBACK_MODEL: ' llama-3.3-70b-versatile ' }).GROQ_FALLBACK_MODEL).toBe(
      'llama-3.3-70b-versatile',
    );
  });

  it('allows OPTIONS preflight and POST /api/ai/parse-workload for the normalized Vercel origin', async () => {
    vi.spyOn(mongoRateLimit, 'consumeRateLimit').mockResolvedValue(true);
    const prodApp = createApp('https://model-meter-eight.vercel.app/');

    const preflight = await request(prodApp)
      .options('/api/ai/parse-workload')
      .set('Origin', 'https://model-meter-eight.vercel.app')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type');
    expect(preflight.status).toBe(204);
    expect(preflight.headers['access-control-allow-origin']).toBe('https://model-meter-eight.vercel.app');
    expect(preflight.headers['access-control-allow-methods']).toContain('POST');

    const post = await request(prodApp)
      .post('/api/ai/parse-workload')
      .set('Origin', 'https://model-meter-eight.vercel.app')
      .send({});
    expect(post.status).toBe(400);
    expect(post.headers['access-control-allow-origin']).toBe('https://model-meter-eight.vercel.app');
    expect(post.body.error.code).toBe('VALIDATION_ERROR');

    const unmounted = await request(prodApp)
      .post('/ai/parse-workload')
      .set('Origin', 'https://model-meter-eight.vercel.app')
      .send({});
    expect(unmounted.status).toBe(404);
    expect(unmounted.body.error.code).toBe('NOT_FOUND');
  });

  it('returns structured retry guidance on provider rate limits and daily quota exhaustion', async () => {
    vi.spyOn(mongoRateLimit, 'consumeRateLimit').mockResolvedValue(true);
    vi.spyOn(aiIntakeService, 'parse')
      .mockRejectedValueOnce(
        new AiIntakeError('AI_PROVIDER_RATE_LIMITED', 429, 'The AI intake provider is temporarily rate limited.', {
          retryAfterSeconds: 45,
          retryAt: '2026-12-18T11:00:45.000Z',
          retryReason: 'provider_rate_limit',
        }),
      )
      .mockRejectedValueOnce(
        new AiIntakeError('AI_DAILY_QUOTA_REACHED', 429, 'AI intake is temporarily at its daily quota. Please try again tomorrow.', {
          retryAfterSeconds: 46800,
          retryAt: '2026-12-19T00:00:00.000Z',
          retryReason: 'daily_quota_exhausted',
        }),
      );

    const providerLimited = await request(app).post('/api/ai/parse-workload').send({ description: 'Chat workload' });
    expect(providerLimited.status).toBe(429);
    expect(providerLimited.body).toEqual({
      error: {
        code: 'AI_PROVIDER_RATE_LIMITED',
        message: 'The AI intake provider is temporarily rate limited.',
        retry: {
          retryAfterSeconds: 45,
          retryAt: '2026-12-18T11:00:45.000Z',
          retryReason: 'provider_rate_limit',
        },
      },
    });

    const dailyLimited = await request(app).post('/api/ai/parse-workload').send({ description: 'Chat workload' });
    expect(dailyLimited.status).toBe(429);
    expect(dailyLimited.body).toEqual({
      error: {
        code: 'AI_DAILY_QUOTA_REACHED',
        message: 'AI intake is temporarily at its daily quota. Please try again tomorrow.',
        retry: {
          retryAfterSeconds: 46800,
          retryAt: '2026-12-19T00:00:00.000Z',
          retryReason: 'daily_quota_exhausted',
        },
      },
    });
  });
});
