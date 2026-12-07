// Provider-neutral OIDC configuration. Credentials are supplied at build time.
// Keep direct process.env references so Expo can inline EXPO_PUBLIC_* variables.
const DEFAULT_SCOPES = 'openid profile email offline_access';

const buildConfig = {
  issuer: process.env.EXPO_PUBLIC_OIDC_ISSUER,
  clientId: process.env.EXPO_PUBLIC_OIDC_CLIENT_ID,
  redirectUri: process.env.EXPO_PUBLIC_OIDC_REDIRECT_URI,
  audience: process.env.EXPO_PUBLIC_OIDC_AUDIENCE || null,
  scopes: (process.env.EXPO_PUBLIC_OIDC_SCOPES || DEFAULT_SCOPES).split(' ').filter(Boolean),
};

const required = (name, value) => {
  if (!value) throw new Error(`oidc_${name}_missing`);
  return value;
};

export function getOidcConfig(env = process.env) {
  const source = env === process.env ? buildConfig : {
    issuer: env.EXPO_PUBLIC_OIDC_ISSUER,
    clientId: env.EXPO_PUBLIC_OIDC_CLIENT_ID,
    redirectUri: env.EXPO_PUBLIC_OIDC_REDIRECT_URI,
    audience: env.EXPO_PUBLIC_OIDC_AUDIENCE || null,
    scopes: (env.EXPO_PUBLIC_OIDC_SCOPES || DEFAULT_SCOPES).split(' ').filter(Boolean),
  };
  return {
    issuer: required('issuer', source.issuer),
    clientId: required('client_id', source.clientId),
    redirectUri: required('redirect_uri', source.redirectUri),
    audience: source.audience || null,
    scopes: [...new Set(source.scopes)],
  };
}

export function isOidcConfigured(env = process.env) {
  try { getOidcConfig(env); return true; } catch { return false; }
}
