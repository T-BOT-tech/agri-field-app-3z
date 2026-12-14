import { describe, expect, it } from 'vitest';
import { calculateArea, validatePolygon, normalizePolygonWinding } from './PolygonDrawer.js';

const square = [
  [38.7, 9.0],
  [38.71, 9.0],
  [38.71, 9.01],
  [38.7, 9.01],
  [38.7, 9.0],
];

describe('field polygon validation', () => {
  it('accepts a valid closed GeoJSON ring', () => {
    expect(validatePolygon(square)).toEqual({ isValid: true, errors: [] });
    expect(calculateArea(square)).toBeGreaterThan(0);
  });

  it('normalizes exterior winding to counter-clockwise without changing the shape', () => {
    const clockwise = [...square].reverse();
    const normalized = normalizePolygonWinding(clockwise);
    expect(normalized).toHaveLength(square.length);
    expect(normalized[0]).toEqual(normalized[normalized.length - 1]);
    const signedArea = normalized.slice(0, -1).reduce((sum, point, index, points) => {
      const next = points[(index + 1) % points.length];
      return sum + point[0] * next[1] - next[0] * point[1];
    }, 0);
    expect(signedArea).toBeGreaterThan(0);
    expect(validatePolygon(normalized).isValid).toBe(true);
    expect(calculateArea(normalized)).toBeGreaterThan(0);
  });

  it('rejects an open ring', () => {
    expect(validatePolygon(square.slice(0, -1)).isValid).toBe(false);
  });

  it('rejects non-finite and out-of-range coordinates', () => {
    expect(validatePolygon([[38, 9], [181, 9], [38, 10], [38, 9]]).isValid).toBe(false);
    expect(validatePolygon([[38, 9], [38.1, 9], [38.1, NaN], [38, 9]]).isValid).toBe(false);
  });

  it('rejects fewer than three distinct vertices and consecutive duplicates', () => {
    expect(validatePolygon([[38, 9], [38.1, 9], [38, 9]]).isValid).toBe(false);
    expect(validatePolygon([[38, 9], [38.1, 9], [38.1, 9], [38, 10], [38, 9]]).isValid).toBe(false);
  });

  it('rejects self-intersecting rings', () => {
    const bowTie = [[38, 9], [38.1, 9.1], [38, 9.1], [38.1, 9], [38, 9]];
    expect(validatePolygon(bowTie).isValid).toBe(false);
  });

  it('rejects antimeridian-crossing rings and excessive complexity', () => {
    expect(validatePolygon([[179, 9], [-179, 9], [-179, 10], [179, 9]]).isValid).toBe(false);
    const many = Array.from({ length: 2001 }, (_, i) => [38 + i / 100000, 9]);
    many.push(many[0]);
    expect(validatePolygon(many).isValid).toBe(false);
  });

  it('does not calculate area for invalid geometry', () => {
    expect(calculateArea(square.slice(0, -1))).toBe(0);
  });
});
