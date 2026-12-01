import { EUDR_POLYGON_THRESHOLD_HA } from './types.js';

const EARTH_RADIUS_METERS = 6371008.8;
const MAX_POLYGON_POSITIONS = 2000;
const EPSILON = 1e-10;

export function normalizePlotGeometry(geometryType, geojsonData, declaredAreaHectares) {
  let geometry;
  try {
    geometry = typeof geojsonData === 'string' ? JSON.parse(geojsonData) : geojsonData;
  } catch {
    return { ok: false, reason: 'invalid_geojson' };
  }
  if (!geometry || typeof geometry !== 'object' || Array.isArray(geometry)) return { ok: false, reason: 'invalid_geojson' };
  if (!['Point', 'Polygon'].includes(geometryType) || geometry.type !== geometryType) {
    return { ok: false, reason: 'geometry_type_mismatch' };
  }

  if (geometryType === 'Point') {
    if (!isPosition(geometry.coordinates)) return { ok: false, reason: 'invalid_geojson_coordinates' };
    const area = Number(declaredAreaHectares);
    if (!Number.isFinite(area) || area <= 0) return { ok: false, reason: 'invalid_plot_area' };
    if (area >= EUDR_POLYGON_THRESHOLD_HA) return { ok: false, reason: 'polygon_required_for_area' };
    return { ok: true, geometry, geojsonData: JSON.stringify(geometry), areaHectares: area };
  }

  const rings = geometry.coordinates;
  if (!Array.isArray(rings) || rings.length < 1) return { ok: false, reason: 'invalid_geojson_coordinates' };
  const totalPositions = rings.reduce((sum, ring) => sum + (Array.isArray(ring) ? ring.length : 0), 0);
  if (totalPositions > MAX_POLYGON_POSITIONS) return { ok: false, reason: 'polygon_too_complex' };

  const normalizedRings = [];
  for (const ring of rings) {
    const result = validateRing(ring);
    if (!result.ok) return result;
    normalizedRings.push(result.ring);
  }
  for (let i = 1; i < normalizedRings.length; i += 1) {
    if (!pointInRing(normalizedRings[i][0], normalizedRings[0])) return { ok: false, reason: 'polygon_hole_outside_boundary' };
    if (ringsIntersect(normalizedRings[i], normalizedRings[0])) return { ok: false, reason: 'invalid_polygon_intersection' };
    for (let j = 1; j < i; j += 1) {
      if (ringsIntersect(normalizedRings[i], normalizedRings[j]) ||
          pointInRing(normalizedRings[i][0], normalizedRings[j]) ||
          pointInRing(normalizedRings[j][0], normalizedRings[i])) {
        return { ok: false, reason: 'invalid_polygon_hole_overlap' };
      }
    }
  }

  const outerArea = sphericalRingArea(normalizedRings[0]);
  const holesArea = normalizedRings.slice(1).reduce((sum, ring) => sum + sphericalRingArea(ring), 0);
  const areaHectares = (outerArea - holesArea) / 10000;
  if (!Number.isFinite(areaHectares) || areaHectares <= 0) return { ok: false, reason: 'invalid_plot_area' };
  geometry.coordinates = normalizedRings;
  return { ok: true, geometry, geojsonData: JSON.stringify(geometry), areaHectares };
}

export function derivePlotRisk(geometryType, areaHectares, existingRisk = 'UNKNOWN') {
  // Geometry can enforce the existing area warning, but it cannot establish forest-cover risk.\n  const trustedRisk = ['PASS', 'WARNING', 'FAIL', 'UNKNOWN'].includes(existingRisk) ? existingRisk : 'UNKNOWN';
  if (trustedRisk === 'FAIL') return 'FAIL';
  if (geometryType === 'Polygon' && Number(areaHectares) < EUDR_POLYGON_THRESHOLD_HA) return 'WARNING';
  return trustedRisk;
}

function isPosition(position) {
  return Array.isArray(position) && (position.length === 2 || position.length === 3) &&
    position.every(Number.isFinite) &&
    position[0] >= -180 && position[0] <= 180 &&
    position[1] >= -90 && position[1] <= 90;
}

function validateRing(ring) {
  if (!Array.isArray(ring) || ring.length < 4 || !ring.every(isPosition)) {
    return { ok: false, reason: 'invalid_polygon_ring' };
  }
  const first = ring[0], last = ring[ring.length - 1];
  if (Math.abs(first[0] - last[0]) > EPSILON || Math.abs(first[1] - last[1]) > EPSILON) {
    return { ok: false, reason: 'polygon_ring_not_closed' };
  }
  for (let i = 1; i < ring.length; i += 1) {
    if (samePoint(ring[i - 1], ring[i])) return { ok: false, reason: 'duplicate_polygon_vertex' };
  }
  for (let i = 1; i < ring.length; i += 1) {\n    if (Math.abs(ring[i][0] - ring[i - 1][0]) > 180) return { ok: false, reason: 'antimeridian_crossing_not_supported' };\n  }\n  const normalized = ring.map(position => position.slice());
  if (ringSelfIntersects(normalized)) return { ok: false, reason: 'self_intersecting_polygon' };
  if (sphericalRingArea(normalized) <= 0.01) return { ok: false, reason: 'invalid_plot_area' };
  return { ok: true, ring: normalized };
}

function samePoint(a, b) {
  return Math.abs(a[0] - b[0]) <= EPSILON && Math.abs(a[1] - b[1]) <= EPSILON;
}

function ringSelfIntersects(ring) {
  const edgeCount = ring.length - 1;
  for (let i = 0; i < edgeCount; i += 1) {
    for (let j = i + 1; j < edgeCount; j += 1) {
      if (j === i + 1 || (i === 0 && j === edgeCount - 1)) continue;
      if (segmentsIntersect(ring[i], ring[i + 1], ring[j], ring[j + 1])) return true;
    }
  }
  return false;
}

function ringsIntersect(a, b) {
  for (let i = 0; i < a.length - 1; i += 1) {
    for (let j = 0; j < b.length - 1; j += 1) {
      if (segmentsIntersect(a[i], a[i + 1], b[j], b[j + 1])) return true;
    }
  }
  return false;
}

function segmentsIntersect(a, b, c, d) {
  const orient = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const onSegment = (p, q, r) =>
    q[0] >= Math.min(p[0], r[0]) - EPSILON && q[0] <= Math.max(p[0], r[0]) + EPSILON &&
    q[1] >= Math.min(p[1], r[1]) - EPSILON && q[1] <= Math.max(p[1], r[1]) + EPSILON;
  const o1 = orient(a, b, c), o2 = orient(a, b, d), o3 = orient(c, d, a), o4 = orient(c, d, b);
  if (((o1 > EPSILON && o2 < -EPSILON) || (o1 < -EPSILON && o2 > EPSILON)) &&
      ((o3 > EPSILON && o4 < -EPSILON) || (o3 < -EPSILON && o4 > EPSILON))) return true;
  return (Math.abs(o1) <= EPSILON && onSegment(a, c, b)) ||
    (Math.abs(o2) <= EPSILON && onSegment(a, d, b)) ||
    (Math.abs(o3) <= EPSILON && onSegment(c, a, d)) ||
    (Math.abs(o4) <= EPSILON && onSegment(c, b, d));
}

function pointInRing(point, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if (((a[1] > point[1]) !== (b[1] > point[1])) &&
        point[0] < ((b[0] - a[0]) * (point[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

function sphericalRingArea(ring) {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const lon1 = ring[i][0] * Math.PI / 180;
    const lon2 = ring[i + 1][0] * Math.PI / 180;
    const lat1 = ring[i][1] * Math.PI / 180;
    const lat2 = ring[i + 1][1] * Math.PI / 180;
    let deltaLon = lon2 - lon1;
    if (deltaLon > Math.PI) deltaLon -= 2 * Math.PI;
    if (deltaLon < -Math.PI) deltaLon += 2 * Math.PI;
    sum += deltaLon * (2 + Math.sin(lat1) + Math.sin(lat2));
  }
  return Math.abs(sum * EARTH_RADIUS_METERS * EARTH_RADIUS_METERS / 2);
}
