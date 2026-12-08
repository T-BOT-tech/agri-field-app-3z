import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const directory = dirname(fileURLToPath(import.meta.url));
const mapView = readFileSync(resolve(directory, 'MapView.js'), 'utf8');

describe('MapLibre map attribution', () => {
  it('keeps the native attribution control explicitly enabled', () => {
    expect(mapView).toMatch(/<Map[\s\S]*?attribution=\{true\}/);
  });

  it('keeps the MapLibre logo visible on the map', () => {
    expect(mapView).toMatch(/<Map[\s\S]*?logo=\{true\}/);
  });
});
