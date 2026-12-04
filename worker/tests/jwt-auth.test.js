import { describe, expect, it } from 'vitest';
import { authenticateRequest } from '../auth.js';

const secret = 'test-secret';
const encoder = new TextEncoder();

function base64url(value) {
  return Buffer.from(value).toString('base64url');
}

async function token(payload) {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64url(JSON.stringify(payload));
  const data = `${header}.${body}`;
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return `${data}.${Buffer.from(signature).toString('base64url')}`;
}

function envFor(user = { id: 'user-1', organization_id: 'org-1', role: 'FIELD_AGENT', status: 'ACTIVE' }, organization = { id: 'org-1', status: 'ACTIVE' }) {
  return {
    JWT_SECRET: secret,
    DB: {
      prepare(sql) {
        return {
          bind() {
            return {
              async first() {
                return sql.includes('FROM users') ? user : organization;
              },
            };
          },
        };
      },
    },
  };
}

const request = jwt => new Request('https://worker.test/api/auth/me', {
  headers: { Authorization: `Bearer ${jwt}` },
});

describe('JWT authentication claim validation', () => {
  it('rejects tokens without an expiration claim', async () => {
    const jwt = await token({ sub: 'user-1' });
    const result = await authenticateRequest(request(jwt), envFor());
    expect(result.ok).toBe(false);
    expect(result.response.status).toBe(401);
  });

  it('rejects expired tokens', async () => {
    const jwt = await token({ sub: 'user-1', exp: Math.floor(Date.now() / 1000) - 1 });
    const result = await authenticateRequest(request(jwt), envFor());
    expect(result.ok).toBe(false);
    expect(result.response.status).toBe(401);
  });

  it('rejects malformed not-before claims', async () => {
    const jwt = await token({ sub: 'user-1', exp: Math.floor(Date.now() / 1000) + 300, nbf: 'now' });
    const result = await authenticateRequest(request(jwt), envFor());
    expect(result.ok).toBe(false);
    expect(result.response.status).toBe(401);
  });

  it('accepts a signed, unexpired token for an active user and organization', async () => {
    const jwt = await token({ sub: 'user-1', exp: Math.floor(Date.now() / 1000) + 300 });
    const result = await authenticateRequest(request(jwt), envFor());
    expect(result.ok).toBe(true);
    expect(result.context).toMatchObject({ userId: 'user-1', organizationId: 'org-1' });
  });
});
