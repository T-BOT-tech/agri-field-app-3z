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
const { applyMapLibreNetworkPolicy } = require(resolve(directory, '../../../plugins/withMapLibreNetworkPolicy.js'));

const mapLibreModuleSource = `package org.maplibre.reactnative.components.mapview

import org.maplibre.android.MapLibre

class MLRNMapViewModule {
    override fun initialize() {
        reactApplicationContext.runOnUiQueueThread {
            MapLibre.getInstance(reactApplicationContext.applicationContext)
        }
    }
}
`;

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

  it('configures the HTTP client inside the MapLibre module after SDK initialization', () => {
    const updated = applyMapLibreNetworkPolicy(mapLibreModuleSource);
    const initIndex = updated.indexOf(
      'MapLibre.getInstance(reactApplicationContext.applicationContext)',
    );
    const clientIndex = updated.indexOf('HttpRequestUtil.setOkHttpClient(mapHttpClient)');
    expect(initIndex).toBeGreaterThan(-1);
    expect(clientIndex).toBeGreaterThan(initIndex);
    expect(updated).toContain('AGRI_FIELD_MAP_NETWORK_POLICY');
    expect(updated).not.toContain('WellKnownTileServer');
    expect(applyMapLibreNetworkPolicy(updated)).toBe(updated);
  });

  it('registers the MapLibre Expo config plugin for native builds', () => {
    const plugins = appConfig.plugins.map(plugin => Array.isArray(plugin) ? plugin[0] : plugin);
    expect(plugins).toContain('@maplibre/maplibre-react-native');
    expect(plugins).toContain('./plugins/withMapLibreNetworkPolicy');
  });
});
