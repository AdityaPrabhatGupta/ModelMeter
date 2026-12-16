import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { app, createApp } from './app.js';
import { normalizeOrigin, parseEnv } from './config/env.js';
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
});
