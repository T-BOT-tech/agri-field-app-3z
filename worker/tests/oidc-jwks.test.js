import { describe, expect, it, vi } from 'vitest';
import { authenticateRequest } from '../auth.js';

const encoder = new TextEncoder();
const issuer = 'https://issuer.example.test';
const audience = 'agri-field-api';

function base64url(value) { return Buffer.from(value).toString('base64url'); }

async function makeKey(kid) {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  );
  const publicJwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
  return { pair, jwk: { ...publicJwk, kid, use: 'sig', alg: 'RS256' } };
}

async function makeToken(pair, kid, claims = {}) {
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid }));
  const payload = base64url(JSON.stringify({
    sub: 'user-1', iss: issuer, aud: audience,
    exp: Math.floor(Date.now() / 1000) + 300,
    ...claims,
  }));
  const input = `${header}.${payload}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, encoder.encode(input));
  return `${input}.${Buffer.from(signature).toString('base64url')}`;
}

function envFor(jwksUrl) {
  return {
    OIDC_JWKS_URL: jwksUrl,
    JWT_ISSUER: issuer,
    JWT_AUDIENCE: audience,
    DB: {
      prepare(sql) {
        return { bind() { return { first: async () => sql.includes('FROM users')
          ? { id: 'user-1', organization_id: 'org-1', role: 'FIELD_AGENT', status: 'ACTIVE' }
          : { id: 'org-1', status: 'ACTIVE' } }; } };
      },
    },
  };
}

function request(jwt) {
  return new Request('https://worker.example.test/api/auth/me', { headers: { Authorization: `Bearer ${jwt}` } });
}

describe('OIDC JWKS validation', () => {
  it('refreshes a cached JWKS once when a provider presents a newly rotated kid', async () => {
    const oldKey = await makeKey('old-key');
    const rotatedKey = await makeKey('rotated-key');
    const jwt = await makeToken(rotatedKey.pair, 'rotated-key');
    const jwksUrl = `https://issuer.example.test/.well-known/jwks.json?rotation-test=${Date.now()}`;
    global.fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ keys: [oldKey.jwk] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ keys: [oldKey.jwk, rotatedKey.jwk] }) });

    const result = await authenticateRequest(request(jwt), envFor(jwksUrl));

    expect(result.ok).toBe(true);
    expect(result.context.userId).toBe('user-1');
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('rejects a token whose issuer or audience does not match the configured API', async () => {
    const key = await makeKey(`claims-key-${Date.now()}`);
    const jwksUrl = `https://issuer.example.test/.well-known/jwks.json?claims-test=${Date.now()}`;
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ keys: [key.jwk] }) });
    const wrongIssuer = await makeToken(key.pair, key.jwk.kid, { iss: 'https://other-issuer.example.test' });
    const issuerResult = await authenticateRequest(request(wrongIssuer), envFor(jwksUrl));
    expect(issuerResult.ok).toBe(false);
    expect(issuerResult.response.status).toBe(401);

    const wrongAudience = await makeToken(key.pair, key.jwk.kid, { aud: 'another-api' });
    const audienceResult = await authenticateRequest(request(wrongAudience), envFor(jwksUrl));
    expect(audienceResult.ok).toBe(false);
    expect(audienceResult.response.status).toBe(401);
  });
});
