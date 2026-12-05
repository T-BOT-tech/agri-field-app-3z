import { describe, expect, it } from 'vitest';
import { appendGpsFix, normalizeGpsFix, summarizeGpsTrace } from './gps-trace';

describe('GPS perimeter trace', () => {
  it('normalizes valid fixes in GeoJSON coordinate order and retains accuracy', () => {
    expect(normalizeGpsFix({
      timestamp: 1796407200000,
      coords: { longitude: 38.7, latitude: 9.03, accuracy: 7.5 },
    })).toEqual({
      coordinate: [38.7, 9.03],
      accuracyMeters: 7.5,
      capturedAt: new Date(1796407200000).toISOString(),
      quality: 'GOOD',
    });
  });

  it('rejects invalid or out-of-range coordinates', () => {
    expect(normalizeGpsFix({ coords: { longitude: 181, latitude: 9 } })).toBeNull();
    expect(normalizeGpsFix({ coords: { longitude: 38, latitude: NaN } })).toBeNull();
  });

  it('classifies accuracy without silently rejecting lower-quality fixes', () => {
    expect(normalizeGpsFix({ timestamp: 1000, coords: { longitude: 38, latitude: 9, accuracy: 18 } }).quality).toBe('FAIR');
    expect(normalizeGpsFix({ timestamp: 1000, coords: { longitude: 38, latitude: 9, accuracy: 45 } }).quality).toBe('POOR');
    expect(normalizeGpsFix({ timestamp: 1000, coords: { longitude: 38, latitude: 9 } }).quality).toBe('UNKNOWN');
  });

  it('filters near-identical duplicate fixes within the time window', () => {
    const first = normalizeGpsFix({ timestamp: 1000, coords: { longitude: 38.7, latitude: 9, accuracy: 5 } });
    const duplicate = normalizeGpsFix({ timestamp: 1500, coords: { longitude: 38.700001, latitude: 9, accuracy: 6 } });
    const next = normalizeGpsFix({ timestamp: 3000, coords: { longitude: 38.7001, latitude: 9, accuracy: 6 } });
    const trace = appendGpsFix(appendGpsFix([], first), duplicate);
    expect(trace).toHaveLength(1);
    expect(appendGpsFix(trace, next)).toHaveLength(2);
  });

  it('summarizes capture interval and median accuracy', () => {
    const trace = [
      normalizeGpsFix({ timestamp: 1000, coords: { longitude: 38.7, latitude: 9, accuracy: 5 } }),
      normalizeGpsFix({ timestamp: 2000, coords: { longitude: 38.71, latitude: 9, accuracy: 15 } }),
      normalizeGpsFix({ timestamp: 3000, coords: { longitude: 38.72, latitude: 9, accuracy: 40 } }),
    ];
    expect(summarizeGpsTrace(trace)).toEqual({
      mode: 'GPS_TRACE',
      fixCount: 3,
      startedAt: new Date(1000).toISOString(),
      endedAt: new Date(3000).toISOString(),
      medianAccuracyMeters: 15,
      poorAccuracyFixCount: 1,
    });
  });
});
