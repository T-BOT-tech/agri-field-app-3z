// GPS perimeter trace normalization and duplicate filtering.
// Canonical coordinates are GeoJSON [longitude, latitude]. Accuracy is retained
// as provenance; imperfect fixes are not silently discarded or called survey-grade.

const EARTH_RADIUS_M = 6371008.8;

// Keep the closed GeoJSON ring within PolygonDrawer's 2,000-position limit.
export const MAX_GPS_TRACE_FIXES = 1999;

export function normalizeGpsFix(location) {
  const latitude = location?.coords?.latitude;
  const longitude = location?.coords?.longitude;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;

  const accuracy = location.coords.accuracy;
  const accuracyMeters = Number.isFinite(accuracy) && accuracy >= 0 ? accuracy : null;
  const timestamp = Number.isFinite(location.timestamp) && location.timestamp > 0
    ? new Date(location.timestamp).toISOString()
    : new Date().toISOString();

  return {
    coordinate: [longitude, latitude],
    accuracyMeters,
    capturedAt: timestamp,
    quality: accuracyMeters == null ? 'UNKNOWN'
      : accuracyMeters <= 10 ? 'GOOD'
        : accuracyMeters <= 30 ? 'FAIR' : 'POOR',
  };
}

function distanceMeters(a, b) {
  const toRadians = value => value * Math.PI / 180;
  const lat1 = toRadians(a[1]), lat2 = toRadians(b[1]);
  const dLat = lat2 - lat1, dLon = toRadians(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Append a valid fix unless it is a near-identical repeat inside the time window.
 * Poor-accuracy fixes remain available to the operator and are marked POOR.
 */
export function appendGpsFix(trace, fix, {
  minDistanceMeters = 1,
  minIntervalMs = 1000,
  maxFixes = MAX_GPS_TRACE_FIXES,
} = {}) {
  if (!Array.isArray(trace) || !fix?.coordinate || !Array.isArray(fix.coordinate)) return trace || [];
  if (trace.length >= maxFixes) return trace;
  const previous = trace[trace.length - 1];
  if (previous) {
    const elapsed = Date.parse(fix.capturedAt) - Date.parse(previous.capturedAt);
    if (distanceMeters(previous.coordinate, fix.coordinate) < minDistanceMeters
      && Number.isFinite(elapsed) && elapsed >= 0 && elapsed < minIntervalMs) {
      return trace;
    }
  }
  return [...trace, fix];
}

export function summarizeGpsTrace(trace) {
  const accuracies = (trace || [])
    .map(point => point.accuracyMeters)
    .filter(value => Number.isFinite(value))
    .sort((a, b) => a - b);
  const medianAccuracyMeters = accuracies.length
    ? (accuracies.length % 2
      ? accuracies[(accuracies.length - 1) / 2]
      : (accuracies[accuracies.length / 2 - 1] + accuracies[accuracies.length / 2]) / 2)
    : null;
  return {
    mode: 'GPS_TRACE',
    fixCount: (trace || []).length,
    startedAt: trace?.[0]?.capturedAt || null,
    endedAt: trace?.[trace.length - 1]?.capturedAt || null,
    medianAccuracyMeters,
    poorAccuracyFixCount: (trace || []).filter(point => point.quality === 'POOR').length,
  };
}
