import { describe, expect, it } from 'vitest';
import { createGenerationGuard } from './lifecycle-guard.js';

describe('mapping lifecycle generation guard', () => {
  it('accepts work created for the active route generation', () => {
    const guard = createGenerationGuard();
    const route = guard.begin();

    expect(guard.current()).toBe(route);
    expect(guard.isCurrent(route)).toBe(true);
  });

  it('invalidates pending work when the route identity changes', () => {
    const guard = createGenerationGuard();
    const oldRoute = guard.begin();
    const newRoute = guard.begin();

    expect(guard.isCurrent(oldRoute)).toBe(false);
    expect(guard.isCurrent(newRoute)).toBe(true);
  });

  it('does not let stale cleanup invalidate a newer route', () => {
    const guard = createGenerationGuard();
    const oldRoute = guard.begin();
    const newRoute = guard.begin();

    guard.invalidate(oldRoute);

    expect(guard.isCurrent(newRoute)).toBe(true);
  });

  it('invalidates an in-flight native subscription request on pause', () => {
    const guard = createGenerationGuard();
    const request = guard.begin();

    guard.invalidateCurrent();

    expect(guard.isCurrent(request)).toBe(false);
  });

  it('does not reactivate work after cleanup', () => {
    const guard = createGenerationGuard();
    const route = guard.begin();

    guard.invalidate(route);

    expect(guard.isCurrent(route)).toBe(false);
    expect(guard.isCurrent(guard.current())).toBe(true);
  });
});
