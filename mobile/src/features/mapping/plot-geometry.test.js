import { describe, expect, it } from 'vitest';
import { parsePlotBoundaryCoordinates } from './plot-geometry.js';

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

describe('parsePlotBoundaryCoordinates', () => {
  it('converts a closed GeoJSON Polygon ring into map coordinates', () => {
    expect(parsePlotBoundaryCoordinates(square)).toEqual([
      { latitude: 9.0, longitude: 38.7 },
      { latitude: 9.0, longitude: 38.71 },
      { latitude: 9.01, longitude: 38.71 },
      { latitude: 9.01, longitude: 38.7 },
    ]);
  });

  it('accepts a serialized GeoJSON Feature', () => {
    expect(parsePlotBoundaryCoordinates(JSON.stringify({
      type: 'Feature',
      geometry: square,
      properties: {},
    }))).toHaveLength(4);
  });

  it('rejects malformed JSON and unsupported geometry', () => {
    expect(parsePlotBoundaryCoordinates('{bad json')).toBeNull();
    expect(parsePlotBoundaryCoordinates({ type: 'Point', coordinates: [38.7, 9.0] })).toBeNull();
  });

  it('rejects non-finite and out-of-range coordinates', () => {
    expect(parsePlotBoundaryCoordinates({
      type: 'Polygon',
      coordinates: [[[38.7, 9], [181, 9], [38.71, 9.01], [38.7, 9]]],
    })).toBeNull();
    expect(parsePlotBoundaryCoordinates({
      type: 'Polygon',
      coordinates: [[[38.7, 9], [38.71, 9], [38.71, NaN], [38.7, 9]]],
    })).toBeNull();
  });

  it('rejects polygon rings that are not closed', () => {
    expect(parsePlotBoundaryCoordinates({
      type: 'Polygon',
      coordinates: [[[38.7, 9], [38.71, 9], [38.71, 9.01], [38.7, 9.01]]],
    })).toBeNull();
  });

  it('rejects rings with fewer than three distinct vertices', () => {
    expect(parsePlotBoundaryCoordinates({
      type: 'Polygon',
      coordinates: [[[38.7, 9], [38.71, 9], [38.7, 9]]],
    })).toBeNull();
  });
});
