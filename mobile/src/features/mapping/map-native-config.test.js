import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const directory = dirname(fileURLToPath(import.meta.url));
const mobilePackage = JSON.parse(readFileSync(resolve(directory, '../../../package.json'), 'utf8'));
const appConfig = JSON.parse(readFileSync(resolve(directory, '../../../app.json'), 'utf8')).expo;
const lockfile = readFileSync(resolve(directory, '../../../../pnpm-lock.yaml'), 'utf8');

describe('MapLibre native build configuration', () => {
  it('declares MapLibre as a direct mobile dependency and locks it', () => {
    expect(mobilePackage.dependencies['@maplibre/maplibre-react-native']).toBe('11.5.2');
    expect(lockfile).toContain("'@maplibre/maplibre-react-native':");
    expect(lockfile).toContain('specifier: 11.5.2');
  });

  it('enables the New Architecture required by MapLibre v11', () => {
    expect(appConfig.newArchEnabled).toBe(true);
    const [major, minor] = mobilePackage.dependencies['react-native'].split('.').map(Number);
    expect(major > 0 || minor >= 80).toBe(true);
  });

  it('registers the MapLibre Expo config plugin for native builds', () => {
    const plugins = appConfig.plugins.map(plugin => Array.isArray(plugin) ? plugin[0] : plugin);
    expect(plugins).toContain('@maplibre/maplibre-react-native');
  });
});
