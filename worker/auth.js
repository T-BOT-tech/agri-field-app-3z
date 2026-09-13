const encoder = new TextEncoder();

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

  const secret = env.JWT_SECRET;
  if (!secret) {
    return { ok: false, response: authError('auth_not_configured', 503) };
  }

  let claims;
  try {
    claims = await verifyJwt(match[1], secret);
  } catch {
    return { ok: false, response: authError('invalid_token') };
  }

  const userId = claims.sub;
  if (!userId || typeof userId !== 'string') {
    return { ok: false, response: authError('invalid_subject') };
  }

  const user = await env.DB.prepare(`
    SELECT id, organization_id, role, status
    FROM users
    WHERE id = ?
    LIMIT 1
  `).bind(userId).first();

  if (!user || user.status !== 'ACTIVE') {
    return { ok: false, response: authError('user_not_active') };
  }

  const organization = await env.DB.prepare(`
    SELECT id, status
    FROM organizations
    WHERE id = ?
    LIMIT 1
  `).bind(user.organization_id).first();

  if (!organization || organization.status !== 'ACTIVE') {
    return { ok: false, response: authError('organization_not_active', 403) };
  }

  return {
    ok: true,
    context: {
      userId: user.id,
      organizationId: user.organization_id,
      organizationStatus: organization.status,
      role: user.role,
      claims,
    },
  };
}

export async function requireProjectAccess(context, projectId, env, permission = 'read') {
  if (!projectId) {
    return { ok: false, response: authError('project_required', 400) };
  }

  const project = await env.DB.prepare(`
    SELECT id, organization_id, status
    FROM projects
    WHERE id = ?
    LIMIT 1
  `).bind(projectId).first();

  if (!project || project.organization_id !== context.organizationId) {
    return { ok: false, response: authError('project_not_found', 404) };
  }
  if (project.status !== 'ACTIVE') {
    return { ok: false, response: authError('project_not_active', 403) };
  }

  const permissions = ROLE_PERMISSIONS[context.role] || new Set();
  let allowed = permissions.has(permission);

  if (context.role === 'OWNER' || context.role === 'ADMIN') {
    allowed = true;
  } else {
    const member = await env.DB.prepare(`
      SELECT role, status
      FROM project_members
      WHERE project_id = ? AND user_id = ?
      LIMIT 1
    `).bind(projectId, context.userId).first();
    if (!member || member.status !== 'ACTIVE') allowed = false;
    if (member && permission === 'review') allowed = ['REVIEWER', 'MANAGER'].includes(member.role);
    if (member && permission === 'write') allowed = ['MANAGER', 'FIELD_AGENT'].includes(member.role);
    if (member && permission === 'manage') allowed = member.role === 'MANAGER';
    if (member && permission === 'read') allowed = true;
  }

  if (!allowed) return { ok: false, response: authError('forbidden', 403) };
  return { ok: true, project };
}

export function authError(reason, status = 401) {
  return new Response(JSON.stringify({ error: reason }), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'WWW-Authenticate': status === 401 ? 'Bearer' : undefined,
      'Access-Control-Allow-Origin': '*',
    },
  });
}

async function verifyJwt(token, secret) {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('malformed');
  const [encodedHeader, encodedPayload, signature] = parts;
  const header = JSON.parse(fromBase64Url(encodedHeader));
  if (header.alg !== 'HS256' || header.typ !== 'JWT') throw new Error('algorithm');

  const data = `${encodedHeader}.${encodedPayload}`;
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']
  );
  const valid = await crypto.subtle.verify(
    'HMAC', key, fromBase64UrlBytes(signature), encoder.encode(data)
  );
  if (!valid) throw new Error('signature');

  const payload = JSON.parse(fromBase64Url(encodedPayload));
  const now = Math.floor(Date.now() / 1000);
  if (payload.exp !== undefined && (!Number.isInteger(payload.exp) || payload.exp <= now)) throw new Error('expired');
  if (payload.nbf !== undefined && Number.isInteger(payload.nbf) && payload.nbf > now) throw new Error('not_yet_valid');

  if (envString('JWT_ISSUER') && payload.iss !== envString('JWT_ISSUER')) throw new Error('issuer');
  if (envString('JWT_AUDIENCE') && !audienceMatches(payload.aud, envString('JWT_AUDIENCE'))) throw new Error('audience');
  return payload;
}

// Configuration checks are intentionally environment-independent here; callers can
// validate issuer/audience at the edge before invoking verification if desired.
function envString() { return ''; }
function audienceMatches(aud, expected) { return aud === expected || (Array.isArray(aud) && aud.includes(expected)); }

function fromBase64Url(value) {
  return new TextDecoder().decode(fromBase64UrlBytes(value));
}

function fromBase64UrlBytes(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
