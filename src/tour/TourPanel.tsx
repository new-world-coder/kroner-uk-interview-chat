import { useEffect, useRef } from 'react';
import { TOUR_STOPS, type TourActionId } from './stops';
import type { TourControls } from './useTour';
import styles from './Tour.module.css';

interface TourPanelProps {
  index: number;
  tour: TourControls;
  actions: Record<TourActionId, () => void>;
  debug: boolean;
}

export function TourPanel({ index, tour, actions, debug }: TourPanelProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const stop = TOUR_STOPS[index];

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  if (!stop) return null;
  const { action } = stop;
  const lockedBehindDebug = action?.id === 'malicious' && !debug;

  return (
    <section className={styles.panel} role="dialog" aria-modal="false" aria-labelledby="tour-heading">
      <header className={styles.panelHeader}>
        <h2 id="tour-heading" ref={headingRef} tabIndex={-1} className={styles.heading}>
          Demo Tour
        </h2>
        <span className={styles.progress} aria-live="polite">
          Stop {index + 1} of {TOUR_STOPS.length}: {stop.title}
        </span>
        <button type="button" className={styles.close} onClick={tour.close} aria-label="Close tour">
          ×
        </button>
      </header>

      <ol className={styles.stops}>
        {TOUR_STOPS.map((s, i) => (
          <li key={s.title}>
            <button
              type="button"
              className={styles.stop}
              aria-current={i === index ? 'step' : undefined}
              onClick={() => tour.open(i)}
            >
              <span className={styles.stopNumber}>{i + 1}</span>
              {s.title}
            </button>
          </li>
        ))}
      </ol>

      {action && (
        <div className={styles.action}>
          {lockedBehindDebug ? (
            <a href={`?debug=1#tour/${index + 1}`}>Reload with the ?debug=1 flag to unlock the malicious sample</a>
          ) : (
            <button type="button" onClick={actions[action.id]}>
              {action.label}
            </button>
          )}
        </div>
      )}

      <nav className={styles.nav} aria-label="Tour navigation">
        <button type="button" onClick={tour.prev} disabled={index === 0}>
          ← Previous
        </button>
        <button type="button" onClick={tour.next} disabled={index === TOUR_STOPS.length - 1}>
          Next →
        </button>
      </nav>
      <p className={styles.keys}>
        <kbd>←</kbd> <kbd>→</kbd> move · <kbd>Esc</kbd> closes · <kbd>t</kbd> tour · <kbd>d</kbd> dev overlay
      </p>
    </section>
  );
}
