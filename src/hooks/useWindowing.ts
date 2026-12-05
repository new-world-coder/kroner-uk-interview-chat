import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

export const VIRTUALISE_AFTER = 40;
const ESTIMATED_ROW_PX = 96;
const OVERSCAN_ROWS = 6;

export interface WindowRange {
  start: number;
  end: number;
  padTop: number;
  padBottom: number;
  measureRef: (el: HTMLElement | null) => void;
  onScroll: () => void;
}

/**
 * Index-and-offset windowing. Row heights are measured with a ResizeObserver and
 * cached by key; unmeasured rows use ESTIMATED_ROW_PX. Offsets are a prefix sum
 * recomputed per render (O(n)), which is fine for thousands of rows, not millions.
 */
export function useWindowing(containerRef: RefObject<HTMLElement>, keys: readonly string[]): WindowRange {
  const enabled = keys.length > VIRTUALISE_AFTER;
  const heights = useRef(new Map<string, number>());
  const [, setVersion] = useState(0);
  const [viewport, setViewport] = useState({ top: 0, height: 0 });
  const observer = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      let changed = false;
      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        if (!el.isConnected) {
          ro.unobserve(el);
          continue;
        }
        const key = el.dataset.key;
        const h = el.offsetHeight;
        if (key && h > 0 && heights.current.get(key) !== h) {
          heights.current.set(key, h);
          changed = true;
        }
      }
      if (changed) setVersion((v) => v + 1);
    });
    // Child ref callbacks run before this effect, so rows already in the DOM are picked up here.
    containerRef.current?.querySelectorAll<HTMLElement>('[data-key]').forEach((el) => ro.observe(el));
    observer.current = ro;
    return () => {
      ro.disconnect();
      observer.current = null;
    };
  }, [containerRef]);

  const measureRef = useCallback((el: HTMLElement | null) => {
    if (el) observer.current?.observe(el);
  }, []);

  const readViewport = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    setViewport((v) => (v.top === el.scrollTop && v.height === el.clientHeight ? v : { top: el.scrollTop, height: el.clientHeight }));
  }, [containerRef]);

  useLayoutEffect(() => {
    if (enabled) readViewport();
  }, [enabled, readViewport, keys.length]);

  const onScroll = useCallback(() => {
    if (enabled) readViewport();
  }, [enabled, readViewport]);

  if (!enabled) return { start: 0, end: keys.length, padTop: 0, padBottom: 0, measureRef, onScroll };

  const offsets = new Array<number>(keys.length + 1);
  offsets[0] = 0;
  keys.forEach((key, i) => {
    offsets[i + 1] = (offsets[i] ?? 0) + (heights.current.get(key) ?? ESTIMATED_ROW_PX);
  });
  const total = offsets[keys.length] ?? 0;
  const at = (i: number): number => offsets[i] ?? 0;

  let first = 0;
  while (first < keys.length && at(first + 1) < viewport.top) first += 1;
  let last = first;
  while (last < keys.length && at(last) < viewport.top + viewport.height) last += 1;

  const start = Math.max(0, first - OVERSCAN_ROWS);
  const end = Math.min(keys.length, last + OVERSCAN_ROWS);
  return { start, end, padTop: at(start), padBottom: total - at(end), measureRef, onScroll };
}
