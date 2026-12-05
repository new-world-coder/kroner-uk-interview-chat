import { useEffect, useRef } from 'react';

const counts = new Map<string, number>();

/**
 * Module-level registry of committed renders per component name. Kept as an object
 * so tests can spy on `record`.
 */
export const renderCounter = {
  record(name: string): void {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  },
  get: (name: string): number => counts.get(name) ?? 0,
  entries: (): Array<[string, number]> => [...counts.entries()],
  reset(): void {
    counts.clear();
  },
};

/**
 * Counts commits, not render calls. StrictMode double-invokes render bodies and
 * re-runs mount effects, so counting in render (or naively in an effect) would
 * inflate the numbers. Each render mints a fresh token; the effect only records
 * when it sees a token it has not seen, so a StrictMode effect replay is ignored.
 *
 * Returns the number this commit will have, so a component can display it. `alsoAs`
 * records the same commit under a second, aggregate name.
 */
export function useRenderCount(name: string, alsoAs: string | null = null): number {
  const token = {};
  const seen = useRef<object | null>(null);
  useEffect(() => {
    if (seen.current === token) return;
    seen.current = token;
    renderCounter.record(name);
    if (alsoAs !== null) renderCounter.record(alsoAs);
  });
  return renderCounter.get(name) + 1;
}
