import { describe, expect, it } from 'vitest';
import { authenticateRequest } from '../auth.js';

const encoder = new TextEncoder();

function base64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function signJwt(payload, secret) {
  const header = base64url(encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const body = base64url(encoder.encode(JSON.stringify(payload)));
  const data = `${header}.${body}`;
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return `${data}.${base64url(new Uint8Array(signature))}`;
}

function envFor(user) {
  return {
    JWT_SECRET: 'test-secret',
    DB: {
      prepare(sql) {
        return { bind() { return { first: async () => sql.includes('FROM users') ? user : { id: user.organization_id, status: 'ACTIVE' } }; } };
      },
    },
  };
}

describe('JWT authentication', () => {
  it('rejects missing bearer tokens', async () => {
    const result = await authenticateRequest(new Request('https://example.test/api'), envFor({}));
    expect(result.ok).toBe(false);
    expect(result.response.status).toBe(401);
  });

  it('accepts a valid signed token for an active user', async () => {
    const token = await signJwt({ sub: 'user-a', exp: Math.floor(Date.now() / 1000) + 300 }, 'test-secret');
    const result = await authenticateRequest(
      new Request('https://example.test/api', { headers: { Authorization: `Bearer ${token}` } }),
      envFor({ id: 'user-a', organization_id: 'org-a', role: 'FIELD_AGENT', status: 'ACTIVE' }),
    );
    expect(result.ok).toBe(true);
    expect(result.context.organizationId).toBe('org-a');
  });

  it('rejects an expired token', async () => {
    const token = await signJwt({ sub: 'user-a', exp: Math.floor(Date.now() / 1000) - 1 }, 'test-secret');
    const result = await authenticateRequest(
      new Request('https://example.test/api', { headers: { Authorization: `Bearer ${token}` } }),
      envFor({ id: 'user-a', organization_id: 'org-a', role: 'FIELD_AGENT', status: 'ACTIVE' }),
    );
    expect(result.ok).toBe(false);
    expect(result.response.status).toBe(401);
  });
});
