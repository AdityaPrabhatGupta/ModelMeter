import { describe, expect, it } from 'vitest';
import { buildApiUrl, resolveApiBaseUrl } from './apiUrl';

describe('API URL normalization', () => {
  it('appends /api when VITE_API_URL is an origin without /api or with a trailing slash', () => {
    expect(resolveApiBaseUrl('https://modelmeter.onrender.com', true)).toBe('https://modelmeter.onrender.com/api');
    expect(resolveApiBaseUrl('https://modelmeter.onrender.com/', true)).toBe('https://modelmeter.onrender.com/api');
    expect(buildApiUrl('/ai/parse-workload', 'https://modelmeter.onrender.com', true)).toBe(
      'https://modelmeter.onrender.com/api/ai/parse-workload',
    );
  });

  it('avoids duplicating /api when VITE_API_URL or the route path already includes it', () => {
    expect(resolveApiBaseUrl('https://modelmeter.onrender.com/api', true)).toBe('https://modelmeter.onrender.com/api');
    expect(resolveApiBaseUrl('https://modelmeter.onrender.com/api/', true)).toBe('https://modelmeter.onrender.com/api');
    expect(resolveApiBaseUrl('https://modelmeter.onrender.com/api/api/', true)).toBe('https://modelmeter.onrender.com/api');
    expect(buildApiUrl('/api/ai/parse-workload', 'https://modelmeter.onrender.com/api', true)).toBe(
      'https://modelmeter.onrender.com/api/ai/parse-workload',
    );
    expect(buildApiUrl('ai/parse-workload', 'https://modelmeter.onrender.com/api/', true)).toBe(
      'https://modelmeter.onrender.com/api/ai/parse-workload',
    );
  });

  it('falls back to localhost in dev/test and Render in production when VITE_API_URL is empty', () => {
    expect(resolveApiBaseUrl(undefined, false)).toBe('http://localhost:5000/api');
    expect(resolveApiBaseUrl('   ', false)).toBe('http://localhost:5000/api');
    expect(resolveApiBaseUrl(undefined, true)).toBe('https://modelmeter.onrender.com/api');
    expect(buildApiUrl('/cost/analyze', undefined, true)).toBe('https://modelmeter.onrender.com/api/cost/analyze');
    expect(buildApiUrl('/leads', 'https://modelmeter.onrender.com', true)).toBe('https://modelmeter.onrender.com/api/leads');
    expect(buildApiUrl('/reports', 'https://modelmeter.onrender.com', true)).toBe('https://modelmeter.onrender.com/api/reports');
  });
});
