import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';

const directory = dirname(fileURLToPath(import.meta.url));
const mobilePackage = JSON.parse(readFileSync(resolve(directory, '../../../package.json'), 'utf8'));
const appConfig = JSON.parse(readFileSync(resolve(directory, '../../../app.json'), 'utf8')).expo;
const lockfile = readFileSync(resolve(directory, '../../../../pnpm-lock.yaml'), 'utf8');
const require = createRequire(import.meta.url);
const { applyMapLibreApplicationInitialization } = require(resolve(directory, '../../../plugins/withMapLibreNetworkPolicy.js'));

describe('MapLibre native build configuration', () => {
  it('declares MapLibre as a direct mobile dependency and locks it', () => {
    expect(mobilePackage.dependencies['@maplibre/maplibre-react-native']).toBe('11.5.2');
    expect(lockfile).toContain("'@maplibre/maplibre-react-native':");
    expect(lockfile).toContain('specifier: 11.5.2');
  });

  it('uses a React Native release with mandatory New Architecture without an unsupported Expo override', () => {
    expect(appConfig).not.toHaveProperty('newArchEnabled');
    const [major, minor] = mobilePackage.dependencies['react-native'].split('.').map(Number);
    // React Native 0.82+ removes the legacy architecture; MapLibre v11 also requires RN 0.80+.
    expect(major > 0 || minor >= 82).toBe(true);
  });

  it('initializes MapLibre before configuring its HTTP client in Application.onCreate', () => {
    const source = `package com.example\n\nimport android.app.Application\n\nclass MainApplication : Application() {\n  override fun onCreate() {\n    super.onCreate()\n  }\n}\n`;
    const updated = applyMapLibreApplicationInitialization(source);
    expect(updated.indexOf('MapLibre.getInstance(this, null, WellKnownTileServer.MapLibre)')).toBeGreaterThan(-1);
    expect(updated.indexOf('MapLibre.getInstance(this, null, WellKnownTileServer.MapLibre)')).toBeLessThan(updated.indexOf('HttpRequestUtil.setOkHttpClient(mapHttpClient)'));
    expect(updated).toContain('AGRI_FIELD_MAP_NETWORK_POLICY');
    expect(applyMapLibreApplicationInitialization(updated)).toBe(updated);
  });

  it('registers the MapLibre Expo config plugin for native builds', () => {
    const plugins = appConfig.plugins.map(plugin => Array.isArray(plugin) ? plugin[0] : plugin);
    expect(plugins).toContain('@maplibre/maplibre-react-native');
  });
});
