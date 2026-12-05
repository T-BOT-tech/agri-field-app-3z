/**
 * Generation guard for async work tied to a screen/route lifecycle.
 * Starting a newer generation invalidates every token from the prior one.
 */
export function createGenerationGuard() {
  let generation = 0;

  return {
    begin() {
      generation += 1;
      return generation;
    },

    current() {
      return generation;
    },

    isCurrent(token) {
      return token === generation;
    },

    invalidate(token) {
      if (token === generation) generation += 1;
      return generation;
    },

    invalidateCurrent() {
      generation += 1;
      return generation;
    },
  };
}
