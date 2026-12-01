import { describe, expect, it } from 'vitest';
import { derivePlotRisk, normalizePlotGeometry } from '@agri-field/shared';

const smallPolygon = {
  type: 'Polygon',
  coordinates: [[[0, 0], [0.001, 0], [0.001, 0.001], [0, 0.001], [0, 0]]],
};

describe('plot geometry validation', () => {
  it('derives polygon area from coordinates instead of trusting a declared area', () => {
    const result = normalizePlotGeometry('Polygon', JSON.stringify(smallPolygon), 9999);
    expect(result.ok).toBe(true);
    expect(result.areaHectares).toBeGreaterThan(1);
    expect(result.areaHectares).toBeLessThan(2);
    expect(JSON.parse(result.geojsonData)).toEqual(smallPolygon);
  });

  it('accepts a valid point only when declared area is below the polygon threshold', () => {
    expect(normalizePlotGeometry('Point', { type: 'Point', coordinates: [38.7, 9.0] }, 2).ok).toBe(true);
    expect(normalizePlotGeometry('Point', { type: 'Point', coordinates: [38.7, 9.0] }, 4).reason).toBe('polygon_required_for_area');
  });

  it('rejects geometry type mismatches and out-of-range coordinates', () => {
    expect(normalizePlotGeometry('Polygon', { type: 'Point', coordinates: [0, 0] }, 1).reason).toBe('geometry_type_mismatch');
    expect(normalizePlotGeometry('Point', { type: 'Point', coordinates: [181, 0] }, 1).reason).toBe('invalid_geojson_coordinates');
  });

  it('rejects unclosed and self-intersecting polygon rings', () => {
    const unclosed = { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1]]] };
    const crossed = { type: 'Polygon', coordinates: [[[0, 0], [1, 1], [1, 0], [0, 1], [0, 0]]] };
    expect(normalizePlotGeometry('Polygon', unclosed, 1).reason).toBe('polygon_ring_not_closed');
    expect(normalizePlotGeometry('Polygon', crossed, 1).reason).toBe('self_intersecting_polygon');
  });

  it('rejects holes outside the exterior boundary', () => {
    const outsideHole = {
      type: 'Polygon',
      coordinates: [
        [[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]],
        [[3, 3], [4, 3], [4, 4], [3, 4], [3, 3]],
      ],
    };
    expect(normalizePlotGeometry('Polygon', outsideHole, 1).reason).toBe('polygon_hole_outside_boundary');
  });

  it('derives the existing deterministic warning and otherwise preserves server risk', () => {
    expect(derivePlotRisk('Polygon', 1.2, 'FAIL')).toBe('FAIL');
    expect(derivePlotRisk('Polygon', 1.2, 'PASS')).toBe('WARNING');
    expect(derivePlotRisk('Polygon', 5, 'PASS')).toBe('PASS');
    expect(derivePlotRisk('Point', 2, 'UNKNOWN')).toBe('UNKNOWN');
    expect(derivePlotRisk('Polygon', 5, 'UNTRUSTED')).toBe('UNKNOWN');
  });
});
