import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { applyMapLibreNetworkPolicy } = require('../../../plugins/withMapLibreNetworkPolicy');

const source = `package org.maplibre.reactnative

import com.facebook.react.BaseReactPackage

class MLRNPackage : BaseReactPackage() {
    override fun getName() = "MLRNPackage"
}
`;

describe('MapLibre Android network policy config plugin', () => {
  it('sets a global and per-host four-request cap and an app-specific User-Agent', () => {
    const result = applyMapLibreNetworkPolicy(source, '11.5.2');
    expect(result).toContain('maxRequests = 4');
    expect(result).toContain('maxRequestsPerHost = 4');
    expect(result).toContain('AgriField/1.0 (Android)');
    expect(result).toContain('HttpRequestUtil.setOkHttpClient(client)');
  });

  it('is idempotent when Expo prebuild runs more than once', () => {
    const once = applyMapLibreNetworkPolicy(source, '11.5.2');
    const twice = applyMapLibreNetworkPolicy(once, '11.5.2');
    expect(twice).toBe(once);
    expect((twice.match(/AGRI_FIELD_MAP_NETWORK_POLICY/g) || []).length).toBe(1);
  });

  it('fails closed when the MapLibre package version changes', () => {
    expect(() => applyMapLibreNetworkPolicy(source, '11.6.0')).toThrow(
      'Review the native API before upgrading',
    );
  });

  it('fails closed when the expected native entry point changes', () => {
    expect(() => applyMapLibreNetworkPolicy('package org.maplibre.reactnative', '11.5.2')).toThrow(
      'Could not safely locate',
    );
  });
});
