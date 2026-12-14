// src/features/mapping/PolygonDrawer.js
import * as turf from '@turf/turf';
import { EUDR_POLYGON_THRESHOLD_HA } from '@agri-field/shared';

const MAX_POLYGON_POSITIONS = 2000;

/** Normalize a closed exterior ring to GeoJSON's counter-clockwise winding. */
export function normalizePolygonWinding(closedCoordinates) {
  if (!Array.isArray(closedCoordinates) || closedCoordinates.length < 4) return closedCoordinates;
  const vertices = closedCoordinates.slice(0, -1);
  let signedArea = 0;
  for (let i = 0; i < vertices.length; i += 1) {
    const current = vertices[i], next = vertices[(i + 1) % vertices.length];
    signedArea += current[0] * next[1] - next[0] * current[1];
  }
  const ordered = signedArea < 0 ? [...vertices].reverse() : vertices;
  return [...ordered, ordered[0]];
}

/**
 * Validate one exterior GeoJSON ring. Coordinates are [longitude, latitude].
 * The server remains authoritative; this prevents common invalid drafts locally.
 */
export function validatePolygon(coords) {
  const errors = [];
  if (!Array.isArray(coords) || coords.length < 4) {
    return { isValid: false, errors: ['Polygon ring must contain at least 3 vertices and a closing coordinate.'] };
  }
  if (coords.length > MAX_POLYGON_POSITIONS) {
    errors.push(`Polygon exceeds the ${MAX_POLYGON_POSITIONS}-position limit.`);
  }

  const validPositions = coords.every(point =>
    Array.isArray(point) && point.length >= 2 &&
    Number.isFinite(point[0]) && Number.isFinite(point[1]) &&
    point[0] >= -180 && point[0] <= 180 &&
    point[1] >= -90 && point[1] <= 90
  );
  if (!validPositions) {
    errors.push('Every coordinate must be finite and within longitude/latitude bounds.');
    return { isValid: false, errors };
  }

  const first = coords[0], last = coords[coords.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    errors.push('Polygon ring must be closed.');
  }

  const vertices = coords.slice(0, -1);
  const unique = new Set(vertices.map(([lng, lat]) => `${lng},${lat}`));
  if (unique.size < 3) errors.push('Polygon must contain at least 3 distinct vertices.');

  for (let index = 1; index < coords.length; index += 1) {
    if (coords[index][0] === coords[index - 1][0] && coords[index][1] === coords[index - 1][1]) {
      errors.push('Polygon cannot contain consecutive duplicate vertices.');
      break;
    }
    if (Math.abs(coords[index][0] - coords[index - 1][0]) > 180) {
      errors.push('Antimeridian-crossing polygons are not supported yet.');
      break;
    }
  }

  if (errors.length) return { isValid: false, errors };

  try {
    const polygon = turf.polygon([coords]);
    const kinks = turf.kinks(polygon);
    if (kinks.features.length > 0) {
      errors.push(`Polygon self-intersects at ${kinks.features.length} points.`);
    }
    if (!(turf.area(polygon) > 0)) errors.push('Polygon area must be greater than zero.');
  } catch {
    errors.push('Invalid GeoJSON polygon structure.');
  }

  return { isValid: errors.length === 0, errors };
}

/** Calculate approximate area in hectares. Server-side area remains authoritative. */
export function calculateArea(coords) {
  const validation = validatePolygon(coords);
  if (!validation.isValid) return 0;
  try {
    const areaSqMeters = turf.area(turf.polygon([coords]));
    return Number.isFinite(areaSqMeters) ? Number((areaSqMeters / 10000).toFixed(4)) : 0;
  } catch {
    return 0;
  }
}

export function checkEUDRArea(areaHa) {
  if (areaHa >= EUDR_POLYGON_THRESHOLD_HA) {
    return {
      status: 'REQUIRES_POLYGON',
      requiresFullPolygon: true,
      message: '≥ 4 ha → Full polygon boundary required (you have this).',
    };
  }
  return {
    status: 'POINT_ACCEPTED',
    requiresFullPolygon: false,
    message: '< 4 ha → Single GPS point acceptable (polygon also fine).',
  };
}

export function fullEUDRCheck(coords, geometryType = 'Polygon') {
  const validation = validatePolygon(coords);
  if (!validation.isValid) {
    return { compliant: false, errors: validation.errors, areaHa: 0, requiresFullPolygon: false };
  }
  const areaHa = calculateArea(coords);
  const eudr = checkEUDRArea(areaHa);
  if (eudr.requiresFullPolygon && geometryType !== 'Polygon') {
    return {
      compliant: false,
      errors: ['EUDR Violation: ≥ 4 ha requires Polygon geometry.'],
      areaHa,
      requiresFullPolygon: true,
    };
  }
  return {
    compliant: true,
    errors: [],
    areaHa,
    requiresFullPolygon: eudr.requiresFullPolygon,
    eudrStatus: eudr.status,
  };
}
