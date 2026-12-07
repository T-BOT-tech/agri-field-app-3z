const encoder = new TextEncoder();
let jwksCache = { url: null, expiresAt: 0, keys: [] };

const ROLE_PERMISSIONS = {
  OWNER: new Set(['read', 'write', 'manage']),
  ADMIN: new Set(['read', 'write', 'manage']),
  MANAGER: new Set(['read', 'write']),
  FIELD_AGENT: new Set(['read', 'write']),
  REVIEWER: new Set(['read', 'review']),
  VIEWER: new Set(['read']),
};

export async function authenticateRequest(request, env) {
  const header = request.headers.get('Authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return { ok: false, response: authError('missing_bearer_token') };
  if (!env.OIDC_JWKS_URL && !env.JWT_SECRET) return { ok: false, response: authError('auth_not_configured', 503) };

  let claims;
  try {
    claims = env.OIDC_JWKS_URL
      ? await verifyOidcJwt(match[1], env.OIDC_JWKS_URL, env.JWT_ISSUER, env.JWT_AUDIENCE)
      : await verifyJwt(match[1], env.JWT_SECRET, env.JWT_ISSUER, env.JWT_AUDIENCE);
  } catch {
    return { ok: false, response: authError('invalid_token') };
  }

  const userId = claims.sub;
  if (!userId || typeof userId !== 'string') return { ok: false, response: authError('invalid_subject') };

  const user = await env.DB.prepare(`SELECT id, organization_id, role, status FROM users WHERE id = ? LIMIT 1`).bind(userId).first();
  if (!user || user.status !== 'ACTIVE') return { ok: false, response: authError('user_not_active') };

  const organization = await env.DB.prepare(`SELECT id, status FROM organizations WHERE id = ? LIMIT 1`).bind(user.organization_id).first();
  if (!organization || organization.status !== 'ACTIVE') return { ok: false, response: authError('organization_not_active', 403) };

  return { ok: true, context: { userId: user.id, organizationId: user.organization_id, role: user.role, claims } };
}

export async function requireProjectAccess(context, projectId, env, permission = 'read') {
  if (!projectId) return { ok: false, response: authError('project_required', 400) };

  const project = await env.DB.prepare(`SELECT id, organization_id, status FROM projects WHERE id = ? LIMIT 1`).bind(projectId).first();
  if (!project || project.organization_id !== context.organizationId) return { ok: false, response: authError('project_not_found', 404) };
  if (project.status !== 'ACTIVE') return { ok: false, response: authError('project_not_active', 403) };

  if (context.role === 'OWNER' || context.role === 'ADMIN') return { ok: true, project };

  const member = await env.DB.prepare(`SELECT role, status FROM project_members WHERE project_id = ? AND user_id = ? LIMIT 1`).bind(projectId, context.userId).first();
  if (!member || member.status !== 'ACTIVE') return { ok: false, response: authError('forbidden', 403) };

  const allowed = {
    read: ['MANAGER', 'FIELD_AGENT', 'REVIEWER', 'VIEWER'],
    write: ['MANAGER', 'FIELD_AGENT'],
    review: ['MANAGER', 'REVIEWER'],
    manage: ['MANAGER'],
    audit: ['MANAGER'],
  }[permission] || [];
  if (!allowed.includes(member.role)) return { ok: false, response: authError('forbidden', 403) };
  return { ok: true, project };
}

export function authError(reason, status = 401) {
  const headers = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' };
  if (status === 401) headers['WWW-Authenticate'] = 'Bearer';
  return new Response(JSON.stringify({ error: reason }), { status, headers });
}

async function verifyOidcJwt(token, jwksUrl, issuer, audience) {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('malformed');
  const [encodedHeader, encodedPayload, signature] = parts;
  const header = JSON.parse(fromBase64Url(encodedHeader));
  if (header.typ !== 'JWT' || header.alg !== 'RS256' || !header.kid) throw new Error('algorithm');

  let keys = await getJwksKeys(jwksUrl);
  let jwk = keys.find(key => key.kid === header.kid && key.kty === 'RSA');
  // A provider may rotate signing keys before the cache TTL expires. Refresh JWKS
  // once for an unknown kid, then fail closed if the key is still unavailable.
  if (!jwk) {
    keys = await getJwksKeys(jwksUrl, true);
    jwk = keys.find(key => key.kid === header.kid && key.kty === 'RSA');
  }
  if (!jwk) throw new Error('signing_key');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, fromBase64UrlBytes(signature), encoder.encode(`${encodedHeader}.${encodedPayload}`));
  if (!valid) throw new Error('signature');

  const payload = JSON.parse(fromBase64Url(encodedPayload));
  validateClaims(payload, issuer, audience);
  return payload;
}

async function getJwksKeys(url, forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && jwksCache.url === url && jwksCache.expiresAt > now) return jwksCache.keys;
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('jwks_fetch');
  const body = await response.json();
  if (!Array.isArray(body.keys)) throw new Error('jwks_invalid');
  jwksCache = { url, expiresAt: now + 5 * 60 * 1000, keys: body.keys };
  return jwksCache.keys;
}

async function verifyJwt(token, secret, issuer, audience) {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('malformed');
  const [encodedHeader, encodedPayload, signature] = parts;
  const header = JSON.parse(fromBase64Url(encodedHeader));
  if (header.alg !== 'HS256' || header.typ !== 'JWT') throw new Error('algorithm');

  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const valid = await crypto.subtle.verify('HMAC', key, fromBase64UrlBytes(signature), encoder.encode(`${encodedHeader}.${encodedPayload}`));
  if (!valid) throw new Error('signature');

  const payload = JSON.parse(fromBase64Url(encodedPayload));
  validateClaims(payload, issuer, audience);
  return payload;
}

function validateClaims(payload, issuer, audience) {
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isInteger(payload.exp) || payload.exp <= now) throw new Error('expired');
  if (payload.nbf !== undefined && (!Number.isInteger(payload.nbf) || payload.nbf > now)) throw new Error('not_yet_valid');
  if (issuer && payload.iss !== issuer) throw new Error('issuer');
  if (audience && !audienceMatches(payload.aud, audience)) throw new Error('audience');
}

function audienceMatches(aud, expected) {
  return aud === expected || (Array.isArray(aud) && aud.includes(expected));
}

function fromBase64Url(value) { return new TextDecoder().decode(fromBase64UrlBytes(value)); }
function fromBase64UrlBytes(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
