// Provider-neutral OIDC refresh-token lifecycle for public native clients.
// Refresh credentials remain in Expo SecureStore and are never logged.
import * as SecureStore from 'expo-secure-store';
import { getOidcConfig } from './oidc-config';
import { getRefreshToken, setAuthToken, setRefreshToken, clearAuthSession } from './session';

const DISCOVERY_KEY = 'agri.oidc.discovery';
let refreshInFlight = null;

async function discover(issuer) {
  const cached = await SecureStore.getItemAsync(DISCOVERY_KEY);
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      if (parsed?.issuer === issuer && parsed.metadata?.issuer === issuer && parsed.metadata?.token_endpoint) return parsed.metadata;
    } catch {}
    await SecureStore.deleteItemAsync(DISCOVERY_KEY);
  }

  const normalizedIssuer = issuer.endsWith('/') ? issuer.slice(0, -1) : issuer;
  const response = await fetch(`${normalizedIssuer}/.well-known/openid-configuration`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error('oidc_discovery_failed');
  const metadata = await response.json();
  if (metadata.issuer !== issuer || !metadata.token_endpoint) throw new Error('oidc_discovery_issuer_mismatch');
  await SecureStore.setItemAsync(DISCOVERY_KEY, JSON.stringify({ issuer, metadata }));
  return metadata;
}

async function performRefresh() {
  const config = getOidcConfig();
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return null;

  const metadata = await discover(config.issuer);
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: config.clientId,
  });
  const response = await fetch(metadata.token_endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: body.toString(),
  });

  let tokens = {};
  try { tokens = await response.json(); } catch {}
  if (!response.ok) {
    if (tokens.error === 'invalid_grant' || tokens.error === 'invalid_token') {
      await clearAuthSession();
      return null;
    }
    const error = new Error('oidc_refresh_failed');
    error.status = response.status;
    throw error;
  }
  if (!tokens.access_token) throw new Error('oidc_refresh_access_token_missing');

  // Persist the new access token and rotated refresh token before returning it.
  await setAuthToken(tokens.access_token);
  if (tokens.refresh_token) await setRefreshToken(tokens.refresh_token);
  return tokens.access_token;
}

export function refreshAccessToken() {
  if (!refreshInFlight) {
    refreshInFlight = performRefresh().finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}


// Best-effort provider revocation; local logout must still succeed offline.
export async function revokeRefreshToken() {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return false;
  try {
    const config = getOidcConfig();
    const metadata = await discover(config.issuer);
    if (!metadata.revocation_endpoint) return false;
    const body = new URLSearchParams({
      token: refreshToken,
      token_type_hint: 'refresh_token',
      client_id: config.clientId,
    });
    const response = await fetch(metadata.revocation_endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: body.toString(),
    });
    return response.ok || response.status === 400;
  } catch {
    // Network/provider failures do not prevent clearing local credentials.
    return false;
  }
}
