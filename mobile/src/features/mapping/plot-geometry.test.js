import { describe, expect, it } from 'vitest';
import {
  parsePlotBoundaryCoordinates,
  parsePlotBoundaryGeoJSON,
} from './plot-geometry.js';

const square = {
  type: 'Polygon',
  coordinates: [[
    [38.7, 9.0],
    [38.71, 9.0],
    [38.71, 9.01],
    [38.7, 9.01],
    [38.7, 9.0],
  ]],
};

describe('parsePlotBoundaryGeoJSON', () => {
  it('preserves a valid closed Polygon in canonical GeoJSON coordinate order', () => {
    expect(parsePlotBoundaryGeoJSON(square)).toEqual({
      type: 'Feature',
      properties: {},
      geometry: square,
    });
  });

  it('accepts a serialized GeoJSON Feature', () => {
    const feature = { type: 'Feature', geometry: square, properties: { source: 'field' } };
    expect(parsePlotBoundaryGeoJSON(JSON.stringify(feature))).toEqual(feature);
  });

  it('rejects malformed JSON and unsupported geometry', () => {
    expect(parsePlotBoundaryGeoJSON('{bad json')).toBeNull();
    expect(parsePlotBoundaryGeoJSON({ type: 'Point', coordinates: [38.7, 9.0] })).toBeNull();
  });

  it('rejects non-finite and out-of-range coordinates', () => {
    expect(parsePlotBoundaryGeoJSON({
      type: 'Polygon',
      coordinates: [[[38.7, 9], [181, 9], [38.71, 9.01], [38.7, 9]]],
    })).toBeNull();
    expect(parsePlotBoundaryGeoJSON({
      type: 'Polygon',
      coordinates: [[[38.7, 9], [38.71, 9], [38.71, NaN], [38.7, 9]]],
    })).toBeNull();
  });

  it('rejects polygon rings that are not closed', () => {
    expect(parsePlotBoundaryGeoJSON({
      type: 'Polygon',
      coordinates: [[[38.7, 9], [38.71, 9], [38.71, 9.01], [38.7, 9.01]]],
    })).toBeNull();
  });

  it('rejects rings with fewer than three distinct vertices', () => {
    expect(parsePlotBoundaryGeoJSON({
      type: 'Polygon',
      coordinates: [[[38.7, 9], [38.71, 9], [38.7, 9]]],
    })).toBeNull();
  });

  it('rejects polygons with holes instead of discarding interior rings', () => {
    expect(parsePlotBoundaryGeoJSON({
      type: 'Polygon',
      coordinates: [
        square.coordinates[0],
        [[38.702, 9.002], [38.704, 9.002], [38.704, 9.004], [38.702, 9.002]],
      ],
    })).toBeNull();
  });
});

describe('parsePlotBoundaryCoordinates compatibility adapter', () => {
  it('converts a valid GeoJSON ring to React Native coordinate objects', () => {
    expect(parsePlotBoundaryCoordinates(square)).toEqual([
      { latitude: 9.0, longitude: 38.7 },
      { latitude: 9.0, longitude: 38.71 },
      { latitude: 9.01, longitude: 38.71 },
      { latitude: 9.01, longitude: 38.7 },
    ]);
  });
});
