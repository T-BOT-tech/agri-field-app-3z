import { Linking } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { establishSession } from './auth-client';
import { setRefreshToken } from './session';
import { getOidcConfig } from './oidc-config';

const DISCOVERY_KEY = 'agri.oidc.discovery';
const STATE_KEY = 'agri.oidc.state';
const VERIFIER_KEY = 'agri.oidc.code_verifier';

function base64Url(bytes) {
  let binary = '';
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary).split('+').join('-').split('/').join('_').replace(/=+$/g, '');
}
async function randomString(size = 32) {
  const bytes = await Crypto.getRandomBytesAsync(size);
  return base64Url(bytes);
}
async function sha256(value) {
  return Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, new TextEncoder().encode(value));
}
async function codeChallenge(verifier) { return base64Url(new Uint8Array(await sha256(verifier))); }

async function discover(issuer) {
  const cached = await SecureStore.getItemAsync(DISCOVERY_KEY);
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      if (parsed?.issuer === issuer && parsed.metadata?.issuer === issuer && parsed.metadata?.authorization_endpoint && parsed.metadata?.token_endpoint && parsed.metadata?.jwks_uri) return parsed.metadata;
    } catch {}
    await SecureStore.deleteItemAsync(DISCOVERY_KEY);
  }
  const response = await fetch(`${(issuer.endsWith('/') ? issuer.slice(0, -1) : issuer)}/.well-known/openid-configuration`);
  if (!response.ok) throw new Error('oidc_discovery_failed');
  const metadata = await response.json();
  if (metadata.issuer !== issuer) throw new Error('oidc_discovery_issuer_mismatch');
  if (!metadata.authorization_endpoint || !metadata.token_endpoint || !metadata.jwks_uri) throw new Error('oidc_discovery_incomplete');
  await SecureStore.setItemAsync(DISCOVERY_KEY, JSON.stringify({ issuer, metadata }));
  return metadata;
}

export async function beginOidcLogin(env = process.env) {
  const config = getOidcConfig(env);
  const metadata = await discover(config.issuer);
  const state = await randomString(24);
  const verifier = await randomString(48);
  const challenge = await codeChallenge(verifier);
  await SecureStore.setItemAsync(STATE_KEY, state);
  await SecureStore.setItemAsync(VERIFIER_KEY, verifier);
  const authorizationParams = {
    client_id: config.clientId, redirect_uri: config.redirectUri, response_type: 'code',
    scope: config.scopes.join(' '), state, code_challenge: challenge, code_challenge_method: 'S256',
  };
  if (config.audience) authorizationParams.audience = config.audience;
  const params = new URLSearchParams(authorizationParams);
  await Linking.openURL(`${metadata.authorization_endpoint}?${params.toString()}`);
  return { state };
}

export async function completeOidcLogin(callbackUrl, preferredProjectId = null, env = process.env) {
  const config = getOidcConfig(env);
  const parsed = new URL(callbackUrl);
  const expectedRedirect = new URL(config.redirectUri);
  if (parsed.protocol !== expectedRedirect.protocol || parsed.host !== expectedRedirect.host || parsed.pathname !== expectedRedirect.pathname) throw new Error('oidc_redirect_uri_mismatch');

  const code = parsed.searchParams.get('code');
  const returnedState = parsed.searchParams.get('state');
  const providerError = parsed.searchParams.get('error');
  const expectedState = await SecureStore.getItemAsync(STATE_KEY);
  const verifier = await SecureStore.getItemAsync(VERIFIER_KEY);
  const clearTransientState = async () => Promise.all([SecureStore.deleteItemAsync(STATE_KEY), SecureStore.deleteItemAsync(VERIFIER_KEY)]);
  if (!returnedState || !expectedState || returnedState !== expectedState) {
    await clearTransientState();
    throw new Error('oidc_state_mismatch');
  }
  if (providerError) {
    await clearTransientState();
    throw new Error(`oidc_provider_error_${providerError}`);
  }
  if (!code || !verifier) {
    await clearTransientState();
    throw new Error('oidc_verifier_missing');
  }

  try {
    const metadata = await discover(config.issuer);
    const body = new URLSearchParams({ grant_type: 'authorization_code', client_id: config.clientId, code, redirect_uri: config.redirectUri, code_verifier: verifier });
    const response = await fetch(metadata.token_endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: body.toString(),
    });
    if (!response.ok) throw new Error('oidc_token_exchange_failed');
    const tokens = await response.json();
    if (!tokens.access_token) throw new Error('oidc_access_token_missing');
    await clearTransientState();
    const session = await establishSession(tokens.access_token, preferredProjectId);
    if (tokens.refresh_token) await setRefreshToken(tokens.refresh_token);
    return session;
  } catch (error) {
    await clearTransientState();
    throw error;
  }
}
