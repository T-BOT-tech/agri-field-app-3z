import { describe, expect, it } from 'vitest';
import { getOidcConfig, isOidcConfigured } from './oidc-config';

describe('oidc config', () => {
  it('requires deployment-provided issuer, client id, and redirect URI', () => {
    expect(() => getOidcConfig({})).toThrow('oidc_issuer_missing');
    expect(isOidcConfigured({})).toBe(false);
  });

  it('defaults to offline_access for refresh-token support', () => {
    const config = getOidcConfig({
      EXPO_PUBLIC_OIDC_ISSUER: 'https://id.example.test',
      EXPO_PUBLIC_OIDC_CLIENT_ID: 'mobile-client',
      EXPO_PUBLIC_OIDC_REDIRECT_URI: 'agrifield://callback',
    });
    expect(config.scopes).toEqual(['openid', 'profile', 'email', 'offline_access']);
  });

  it('accepts provider-neutral deployment configuration and de-duplicates scopes', () => {
    const config = getOidcConfig({
      EXPO_PUBLIC_OIDC_ISSUER: 'https://id.example.test',
      EXPO_PUBLIC_OIDC_CLIENT_ID: 'mobile-client',
      EXPO_PUBLIC_OIDC_REDIRECT_URI: 'agrifield://callback',
      EXPO_PUBLIC_OIDC_AUDIENCE: 'agri-api',
      EXPO_PUBLIC_OIDC_SCOPES: 'openid profile email offline_access offline_access',
    });

    expect(config).toEqual({
      issuer: 'https://id.example.test',
      clientId: 'mobile-client',
      redirectUri: 'agrifield://callback',
      audience: 'agri-api',
      scopes: ['openid', 'profile', 'email', 'offline_access'],
    });
    expect(isOidcConfigured({
      EXPO_PUBLIC_OIDC_ISSUER: 'https://id.example.test',
      EXPO_PUBLIC_OIDC_CLIENT_ID: 'mobile-client',
      EXPO_PUBLIC_OIDC_REDIRECT_URI: 'agrifield://callback',
    })).toBe(true);
  });
});
