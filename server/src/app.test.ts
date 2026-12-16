import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from './app.js';

describe('API baseline security', () => {
  it('exposes the health check with CORS and security headers', async () => { const response = await request(app).get('/api/health').set('Origin', 'http://localhost:5173'); expect(response.status).toBe(200); expect(response.body).toMatchObject({ status: 'ok', service: 'modelmeter-api' }); expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173'); expect(response.headers['x-content-type-options']).toBe('nosniff'); expect(response.headers['x-frame-options']).toBe('DENY'); });
});
