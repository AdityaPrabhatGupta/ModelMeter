const DEV_DEFAULT_API_URL = 'http://localhost:5000/api';
const PROD_DEFAULT_API_URL = 'https://modelmeter.onrender.com/api';

/**
 * Normalizes the API base URL so it always ends with a single `/api` segment
 * and never contains trailing slashes or duplicated `/api` prefixes.
 */
export function resolveApiBaseUrl(
  rawUrl: string | undefined = import.meta.env.VITE_API_URL,
  isProd: boolean = import.meta.env.PROD,
): string {
  const trimmed = rawUrl?.trim();
  const base = trimmed
    ? trimmed.replace(/\/+$/, '')
    : isProd
      ? PROD_DEFAULT_API_URL
      : DEV_DEFAULT_API_URL;
  return `${base.replace(/(\/api)+$/, '')}/api`;
}

/**
 * Builds a full API endpoint URL from a relative route path without missing or
 * duplicating the `/api` prefix.
 */
export function buildApiUrl(
  path: string,
  rawUrl: string | undefined = import.meta.env.VITE_API_URL,
  isProd: boolean = import.meta.env.PROD,
): string {
  const base = resolveApiBaseUrl(rawUrl, isProd);
  const cleanPath = path.replace(/^\/+/, '').replace(/^(?:api(?:\/+|$))+/, '');
  return cleanPath ? `${base}/${cleanPath}` : base;
}
