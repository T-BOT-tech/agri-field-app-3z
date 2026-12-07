// One mobile API origin shared by auth, sync, evidence, conflicts and marketplace.
// Configure EXPO_PUBLIC_API_URL in the Expo/EAS environment. Never fall back to
// an old Worker hostname or a placeholder service.

export function getApiBaseUrl(env = process.env) {
  // Demo APKs are device-local demonstrations, never API clients. Enforce this
  // at the shared API-origin boundary so manual/retry paths cannot bypass the UI guard.
  if (env?.EXPO_PUBLIC_DEMO_MODE === 'true') throw new Error('demo_network_access_disabled');
  const buildValue = process.env.EXPO_PUBLIC_API_URL;
  const value = env === process.env ? buildValue : env?.EXPO_PUBLIC_API_URL;
  if (typeof value !== 'string' || !value.trim()) throw new Error('api_url_missing');

  let parsed;
  try { parsed = new URL(value.trim()); } catch { throw new Error('api_url_invalid'); }
  if (parsed.username || parsed.password || parsed.search || parsed.hash || (parsed.pathname && parsed.pathname !== '/')) {
    throw new Error('api_url_invalid');
  }
  const localHttpHosts = new Set(['localhost', '127.0.0.1', '10.0.2.2']);
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && localHttpHosts.has(parsed.hostname))) {
    throw new Error('api_url_must_use_https');
  }
  return parsed.origin;
}

export function getSyncEndpoint(env = process.env) {
  return `${getApiBaseUrl(env)}/api/sync/ingest`;
}
