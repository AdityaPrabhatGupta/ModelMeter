import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { app, createApp } from './app.js';
import { normalizeOrigin, parseEnv } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { aiIntakeService } from './services/aiIntake/aiIntakeService.js';
import { AiIntakeError } from './services/aiIntake/types.js';
import * as mongoRateLimit from './services/mongoRateLimit.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('API baseline security', () => {
  it('exposes the health check with CORS and security headers and omits x-powered-by', async () => {
    const response = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'ok', service: 'modelmeter-api' });
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('DENY');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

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

  it('returns safe 400 and 413 responses for malformed JSON and oversized payloads without stack traces', async () => {
    const malformed = await request(app)
      .post('/api/cost/analyze')
      .set('Content-Type', 'application/json')
      .send('{bad-json');
    expect(malformed.status).toBe(400);
    expect(malformed.body).toEqual({
      error: {
        code: 'INVALID_JSON',
        message: 'Request body must be valid JSON.',
      },
    });
    expect(JSON.stringify(malformed.body)).not.toMatch(/SyntaxError|at /);

    const oversized = await request(app)
      .post('/api/cost/analyze')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ workloads: [], pad: 'a'.repeat(1_100_000) }));
    expect(oversized.status).toBe(413);
    expect(oversized.body).toEqual({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request payload exceeds the 1 MB limit.',
      },
    });
    expect(JSON.stringify(oversized.body)).not.toMatch(/PayloadTooLargeError|at /);

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const json = vi.fn();
    const status = vi.fn(() => ({ json }));
    errorHandler(new Error('internal db detail'), {} as never, { status } as never, vi.fn());
    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred.',
      },
    });
    expect(consoleSpy).toHaveBeenCalledTimes(1);
  });

  it('configures Vercel SPA rewrites for client routes without intercepting assets or API routes', () => {
    const rawConfig = readFileSync(resolve(process.cwd(), '../vercel.json'), 'utf8');
    const parsed = JSON.parse(rawConfig) as { outputDirectory?: string; rewrites?: Array<{ source: string; destination: string }> };
    expect(parsed.outputDirectory).toBe('client/dist');
    expect(parsed.rewrites).toHaveLength(1);
    const rule = parsed.rewrites![0];
    expect(rule.destination).toBe('/index.html');
    const pattern = new RegExp(`^${rule.source}$`);
    expect(pattern.test('/analyze')).toBe(true);
    expect(pattern.test('/reports/rpt_1GQavKWcR2Pft5tc9GW7xVf4Ji0hxphP')).toBe(true);
    expect(pattern.test('/assets/index-BzKbvNe2.js')).toBe(false);
    expect(pattern.test('/api/health')).toBe(false);
    expect(pattern.test('/favicon.ico')).toBe(false);
  });
});
