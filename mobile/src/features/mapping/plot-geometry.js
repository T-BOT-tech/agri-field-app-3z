/**
 * Parse saved plot geometry into renderer-independent GeoJSON.
 * Canonical coordinates stay in GeoJSON order: [longitude, latitude].
 * This feature currently edits a single exterior ring; polygons with holes
 * are rejected rather than silently dropping interior rings.
 */
export function parsePlotBoundaryGeoJSON(value) {
  let parsed = value;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return null;
    }
  }

  const feature = parsed?.type === 'Feature' ? parsed : null;
  const geometry = feature ? feature.geometry : parsed;
  if (!geometry || geometry.type !== 'Polygon' || !Array.isArray(geometry.coordinates)) {
    return null;
  }

  // Do not lose interior rings when a saved plot is reopened for editing.
  if (geometry.coordinates.length !== 1) return null;
  const ring = geometry.coordinates[0];
  if (!Array.isArray(ring) || ring.length < 4) return null;

  const valid = ring.every((point) =>
    Array.isArray(point) &&
    point.length >= 2 &&
    typeof point[0] === 'number' &&
    typeof point[1] === 'number' &&
    Number.isFinite(point[0]) &&
    Number.isFinite(point[1]) &&
    point[0] >= -180 && point[0] <= 180 &&
    point[1] >= -90 && point[1] <= 90
  );
  if (!valid) return null;

  const first = ring[0];
  const last = ring[ring.length - 1];
  const closed = first[0] === last[0] && first[1] === last[1];
  if (!closed) return null;

  const vertices = ring.slice(0, -1);
  const unique = new Set(vertices.map(([longitude, latitude]) => `${longitude},${latitude}`));
  if (unique.size < 3) return null;

  return {
    type: 'Feature',
    properties: feature?.properties && typeof feature.properties === 'object' ? feature.properties : {},
    geometry: {
      type: 'Polygon',
      coordinates: [vertices.map(([longitude, latitude]) => [longitude, latitude]).concat([[first[0], first[1]]])],
    },
  };
}

/**
 * Compatibility adapter for existing consumers that still need React Native
 * coordinate objects. New map renderers should consume parsePlotBoundaryGeoJSON.
 */
export function parsePlotBoundaryCoordinates(value) {
  const feature = parsePlotBoundaryGeoJSON(value);
  if (!feature) return null;
  return feature.geometry.coordinates[0]
    .slice(0, -1)
    .map(([longitude, latitude]) => ({ latitude, longitude }));
}
