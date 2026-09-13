// Provider-neutral OIDC configuration. Provider credentials are supplied at build/deploy time.

const required = (name, value) => {
  if (!value) throw new Error(`oidc_${name}_missing`);
  return value;
};

export function getOidcConfig(env = process.env) {
  return {
    issuer: required('issuer', env.EXPO_PUBLIC_OIDC_ISSUER),
    clientId: required('client_id', env.EXPO_PUBLIC_OIDC_CLIENT_ID),
    redirectUri: required('redirect_uri', env.EXPO_PUBLIC_OIDC_REDIRECT_URI),
    audience: env.EXPO_PUBLIC_OIDC_AUDIENCE || null,
    scopes: (env.EXPO_PUBLIC_OIDC_SCOPES || 'openid profile email').split(/\s+/).filter(Boolean),
  };
}

export function isOidcConfigured(env = process.env) {
  return Boolean(
    env.EXPO_PUBLIC_OIDC_ISSUER &&
    env.EXPO_PUBLIC_OIDC_CLIENT_ID &&
    env.EXPO_PUBLIC_OIDC_REDIRECT_URI
  );
}
