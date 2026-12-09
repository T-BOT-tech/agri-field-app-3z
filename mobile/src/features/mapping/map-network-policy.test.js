import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { applyMapLibreNetworkPolicy } = require('../../../plugins/withMapLibreNetworkPolicy');

const source = `package org.maplibre.reactnative.components.mapview

import org.maplibre.android.MapLibre
import org.maplibre.reactnative.NativeMapViewModuleSpec

class MLRNMapViewModule {
    override fun initialize() {
        reactApplicationContext.runOnUiQueueThread {
            MapLibre.getInstance(reactApplicationContext.applicationContext)
        }
    }
}
`;

describe('MapLibre Android network policy config plugin', () => {
  it('installs the bounded HTTP client after the native SDK initialization', () => {
    const result = applyMapLibreNetworkPolicy(source);
    const initIndex = result.indexOf(
      'MapLibre.getInstance(reactApplicationContext.applicationContext)',
    );
    const clientIndex = result.indexOf('HttpRequestUtil.setOkHttpClient(mapHttpClient)');
    expect(initIndex).toBeGreaterThan(-1);
    expect(clientIndex).toBeGreaterThan(initIndex);
    expect(result).toContain('import okhttp3.Dispatcher');
    expect(result).toContain('import okhttp3.OkHttpClient');
    expect(result).toContain('import org.maplibre.android.module.http.HttpRequestUtil');
    expect(result).toContain('maxRequests = 4');
    expect(result).toContain('maxRequestsPerHost = 4');
    expect(result).toContain('AgriField/1.0 (Android)');
    expect(result).not.toContain('WellKnownTileServer');
  });

  it('is idempotent when Expo prebuild runs more than once', () => {
    const once = applyMapLibreNetworkPolicy(source);
    const twice = applyMapLibreNetworkPolicy(once);
    expect(twice).toBe(once);
    expect((twice.match(/AGRI_FIELD_MAP_NETWORK_POLICY/g) || []).length).toBe(1);
  });

  it('fails closed when the upstream native initialization entry point changes', () => {
    expect(() => applyMapLibreNetworkPolicy('package org.maplibre.reactnative')).toThrow(
      'Could not safely locate',
    );
  });
});
