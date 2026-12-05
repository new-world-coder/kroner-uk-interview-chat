import { useCallback, useEffect, useState } from 'react';

const HASH_PATTERN = /^#tour\/(\d+)$/;

/** Returns the zero-based stop index encoded in `#tour/N` (N is one-based), or null. */
export function readTourHash(hash: string, count: number): number | null {
  const match = HASH_PATTERN.exec(hash);
  if (!match) return null;
  const n = Number(match[1]);
  return n >= 1 && n <= count ? n - 1 : null;
}

export interface TourControls {
  index: number | null;
  open: (index?: number) => void;
  close: () => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
}

export function useTour(count: number): TourControls {
  const [index, setIndex] = useState<number | null>(() => readTourHash(window.location.hash, count));

  useEffect(() => {
    const onHashChange = () => setIndex(readTourHash(window.location.hash, count));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [count]);

  // replaceState keeps the hash shareable without stacking a history entry per stop.
  useEffect(() => {
    const { pathname, search, hash } = window.location;
    if (index !== null) {
      const target = `#tour/${index + 1}`;
      if (hash !== target) window.history.replaceState(null, '', `${pathname}${search}${target}`);
    } else if (HASH_PATTERN.test(hash)) {
      window.history.replaceState(null, '', `${pathname}${search}`);
    }
  }, [index]);

  const open = useCallback((i = 0) => setIndex(Math.min(Math.max(i, 0), count - 1)), [count]);
  const close = useCallback(() => setIndex(null), []);
  const toggle = useCallback(() => setIndex((i) => (i === null ? 0 : null)), []);
  const next = useCallback(() => setIndex((i) => (i === null ? i : Math.min(i + 1, count - 1))), [count]);
  const prev = useCallback(() => setIndex((i) => (i === null ? i : Math.max(i - 1, 0))), []);

  return { index, open, close, toggle, next, prev };
}
