import { Linking } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { establishSession } from './auth-client';
import { getOidcConfig } from './oidc-config';

const DISCOVERY_KEY = 'agri.oidc.discovery';
const STATE_KEY = 'agri.oidc.state';
const VERIFIER_KEY = 'agri.oidc.code_verifier';

function base64Url(bytes) {
  let binary = '';
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function randomString(size = 32) {
  const bytes = new Uint8Array(size);
  if (!globalThis.crypto?.getRandomValues) throw new Error('secure_random_unavailable');
  globalThis.crypto.getRandomValues(bytes);
  return base64Url(bytes);
}

async function sha256(value) {
  if (!globalThis.crypto?.subtle) throw new Error('crypto_subtle_unavailable');
  return globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
}

async function codeChallenge(verifier) {
  return base64Url(new Uint8Array(await sha256(verifier)));
}

async function discover(issuer) {
  const cached = await SecureStore.getItemAsync(DISCOVERY_KEY);
  if (cached) {
    try { return JSON.parse(cached); } catch { await SecureStore.deleteItemAsync(DISCOVERY_KEY); }
  }
  const response = await fetch(`${issuer.replace(/\/$/, '')}/.well-known/openid-configuration`);
  if (!response.ok) throw new Error('oidc_discovery_failed');
  const metadata = await response.json();
  if (!metadata.authorization_endpoint || !metadata.token_endpoint) throw new Error('oidc_discovery_incomplete');
  await SecureStore.setItemAsync(DISCOVERY_KEY, JSON.stringify(metadata));
  return metadata;
}

export async function beginOidcLogin(env = process.env) {
  const config = getOidcConfig(env);
  const metadata = await discover(config.issuer);
  const state = randomString(24);
  const verifier = randomString(48);
  const challenge = await codeChallenge(verifier);
  await SecureStore.setItemAsync(STATE_KEY, state);
  await SecureStore.setItemAsync(VERIFIER_KEY, verifier);

  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: config.scopes.join(' '),
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });
  await Linking.openURL(`${metadata.authorization_endpoint}?${params.toString()}`);
  return { state };
}

export async function completeOidcLogin(callbackUrl, preferredProjectId = null) {
  const parsed = new URL(callbackUrl);
  const code = parsed.searchParams.get('code');
  const returnedState = parsed.searchParams.get('state');
  const error = parsed.searchParams.get('error');
  const expectedState = await SecureStore.getItemAsync(STATE_KEY);
  const verifier = await SecureStore.getItemAsync(VERIFIER_KEY);
  if (error) throw new Error(`oidc_provider_error_${error}`);
  if (!code || !returnedState || !expectedState || returnedState !== expectedState) throw new Error('oidc_state_mismatch');
  if (!verifier) throw new Error('oidc_verifier_missing');

  const config = getOidcConfig();
  const metadata = await discover(config.issuer);
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: config.clientId,
    code,
    redirect_uri: config.redirectUri,
    code_verifier: verifier,
  });
  const response = await fetch(metadata.token_endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: body.toString(),
  });
  if (!response.ok) throw new Error('oidc_token_exchange_failed');
  const tokens = await response.json();
  if (!tokens.access_token) throw new Error('oidc_access_token_missing');

  await SecureStore.deleteItemAsync(STATE_KEY);
  await SecureStore.deleteItemAsync(VERIFIER_KEY);
  if (tokens.refresh_token) await SecureStore.setItemAsync('agri.auth.refresh_token', tokens.refresh_token, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK });
  return establishSession(tokens.access_token, preferredProjectId);
}
