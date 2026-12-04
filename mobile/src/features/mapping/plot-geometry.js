/**
 * Convert a saved GeoJSON Polygon boundary into react-native-maps coordinates.
 * Invalid or unsupported saved geometry is rejected before reaching the native map.
 */
export function parsePlotBoundaryCoordinates(value) {
  let parsed = value;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return null;
    }
  }

  const geometry = parsed?.type === 'Feature' ? parsed.geometry : parsed;
  if (!geometry || geometry.type !== 'Polygon' || !Array.isArray(geometry.coordinates)) {
    return null;
  }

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

  return vertices.map(([longitude, latitude]) => ({ latitude, longitude }));
}
