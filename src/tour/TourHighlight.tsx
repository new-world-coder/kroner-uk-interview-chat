import { useEffect, useState } from 'react';
import type { TourStop } from './stops';
import styles from './Tour.module.css';

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const TOOLTIP_WIDTH = 320;
const TOOLTIP_GAP = 12;
const TOOLTIP_HEIGHT = 230;
const REMEASURE_MS = 250;

const sameBox = (a: Box | null, b: Box | null): boolean =>
  a === b || (!!a && !!b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height);

/**
 * Tracks the target's viewport rect. Polling on a short interval (plus scroll/resize)
 * is cruder than observers but catches targets that appear later, such as the error
 * banner or the malicious sample, without the tour knowing anything about them.
 */
function useTargetBox(selector: string): Box | null {
  const [box, setBox] = useState<Box | null>(null);
  useEffect(() => {
    const measure = () => {
      const el = document.querySelector(selector);
      const r = el?.getBoundingClientRect();
      const next = r && r.width > 0 ? { top: r.top, left: r.left, width: r.width, height: r.height } : null;
      setBox((prev) => (sameBox(prev, next) ? prev : next));
    };
    const target = document.querySelector(selector);
    if (target && typeof target.scrollIntoView === 'function') target.scrollIntoView({ block: 'nearest' });
    measure();
    const id = setInterval(measure, REMEASURE_MS);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      clearInterval(id);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [selector]);
  return box;
}

/** Prefers the left side for targets in the right-hand column, then below, above, inside. */
function placeTooltip(box: Box): { top: number; left: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clampTop = (top: number) => Math.min(Math.max(8, top), vh - TOOLTIP_HEIGHT - 8);
  const sideLeft = box.left - TOOLTIP_WIDTH - TOOLTIP_GAP;
  if (box.left > vw / 2 && box.width < vw / 3 && sideLeft > 8) return { top: clampTop(box.top), left: sideLeft };
  const left = Math.min(Math.max(8, box.left), vw - TOOLTIP_WIDTH - 8);
  const below = box.top + box.height + TOOLTIP_GAP;
  if (below + TOOLTIP_HEIGHT < vh) return { top: below, left };
  const above = box.top - TOOLTIP_GAP - TOOLTIP_HEIGHT;
  if (above > 8) return { top: above, left };
  return { top: clampTop(box.top + 16), left: Math.min(left + 16, vw - TOOLTIP_WIDTH - 8) };
}

export function TourHighlight({ stop, number }: { stop: TourStop; number: number }) {
  const box = useTargetBox(stop.selector);
  if (!box) {
    return (
      <div className={styles.tooltip} style={{ top: 72, left: '50%', transform: 'translateX(-50%)' }} role="note">
        <strong>
          {number}. {stop.title}
        </strong>
        <p>{stop.explanation}</p>
        <p className={styles.missing}>The highlighted element is not on screen yet. Use the action button in the tour panel.</p>
      </div>
    );
  }
  const pos = placeTooltip(box);
  return (
    <>
      <div
        className={styles.outline}
        data-testid="tour-outline"
        style={{ top: box.top - 4, left: box.left - 4, width: box.width + 8, height: box.height + 8 }}
        aria-hidden="true"
      />
      <div className={styles.tooltip} style={{ top: pos.top, left: pos.left, width: TOOLTIP_WIDTH }} role="note">
        <strong>
          {number}. {stop.title}
        </strong>
        <p>{stop.explanation}</p>
        <p className={styles.why}>
          <em>Why this matters:</em> {stop.why}
        </p>
      </div>
    </>
  );
}
