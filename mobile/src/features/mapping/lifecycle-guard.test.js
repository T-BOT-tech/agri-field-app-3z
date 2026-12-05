import { describe, expect, it, vi } from 'vitest';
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

  it('removes a native subscription that resolves after route cleanup', async () => {
    const guard = createGenerationGuard();
    const route = guard.begin();
    let resolveSubscription;
    const pendingSubscription = new Promise(resolve => {
      resolveSubscription = resolve;
    });

    const attachSubscription = async () => {
      const subscription = await pendingSubscription;
      if (!guard.isCurrent(route)) {
        subscription.remove();
        return false;
      }
      return true;
    };

    const attaching = attachSubscription();
    guard.invalidate(route);
    const remove = vi.fn();
    resolveSubscription({ remove });

    await expect(attaching).resolves.toBe(false);
    expect(remove).toHaveBeenCalledOnce();
  });
});
