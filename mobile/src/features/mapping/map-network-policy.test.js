import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { applyMapLibreApplicationInitialization } = require('../../../plugins/withMapLibreNetworkPolicy');

const source = `package org.example

import android.app.Application

class MainApplication : Application() {
  override fun onCreate() {
    super.onCreate()
  }
}
`;

describe('MapLibre Android startup initialization', () => {
  it('initializes MapLibre before installing the four-request HTTP client', () => {
    const result = applyMapLibreApplicationInitialization(source);
    const initIndex = result.indexOf('MapLibre.getInstance(this, null, WellKnownTileServer.MapLibre)');
    const clientIndex = result.indexOf('HttpRequestUtil.setOkHttpClient(mapHttpClient)');
    expect(initIndex).toBeGreaterThan(-1);
    expect(clientIndex).toBeGreaterThan(initIndex);
    expect(result).toContain('maxRequests = 4');
    expect(result).toContain('maxRequestsPerHost = 4');
    expect(result).toContain('AgriField/1.0 (Android)');
  });

  it('is idempotent when Expo prebuild runs more than once', () => {
    const once = applyMapLibreApplicationInitialization(source);
    const twice = applyMapLibreApplicationInitialization(once);
    expect(twice).toBe(once);
    expect((twice.match(/AGRI_FIELD_MAP_NETWORK_POLICY/g) || []).length).toBe(1);
  });

  it('fails closed when the generated Kotlin application entry point changes', () => {
    expect(() => applyMapLibreApplicationInitialization('package org.example')).toThrow(
      'Could not safely locate',
    );
  });
});
