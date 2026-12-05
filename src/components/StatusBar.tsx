import { useStoreSelector } from '../lib/storeContext';
import type { CompletedTurn } from '../lib/types';
import styles from './StatusBar.module.css';

const wordCount = (text: string): number => text.split(/\s+/).filter(Boolean).length;

function summarise(turn: CompletedTurn): { visible: string; spoken: string } {
  const words = wordCount(turn.text);
  if (turn.outcome === 'done') return { visible: `Reply complete · ${words} words`, spoken: `Assistant replied: ${turn.text}` };
  if (turn.outcome === 'stopped') return { visible: `Reply stopped · ${words} words kept`, spoken: `Reply stopped. Partial reply: ${turn.text}` };
  // The error banner is role="alert" and announces itself; repeating it here would double up.
  return { visible: 'Reply failed', spoken: '' };
}

/**
 * The live region subscribes only to `lastTurn`, which changes once per completed turn,
 * so screen readers hear one announcement per reply instead of a stream of fragments.
 */
function LiveRegion() {
  const lastTurn = useStoreSelector((s) => s.lastTurn);
  const summary = lastTurn ? summarise(lastTurn) : null;
  return (
    <div className={styles.live} aria-live="polite" aria-atomic="true" data-tour="live-region">
      <span aria-hidden="true">{summary ? summary.visible : 'No replies yet'}</span>
      {summary?.spoken && <span className="sr-only">{summary.spoken}</span>}
    </div>
  );
}

export function StatusBar({ onRetry }: { onRetry: () => void }) {
  const status = useStoreSelector((s) => s.status);
  const error = useStoreSelector((s) => s.error);
  return (
    <div className={styles.bar} data-tour="status-bar">
      {status === 'streaming' && (
        <span className={styles.streaming}>
          <span className={styles.dot} aria-hidden="true" /> Assistant is replying…
        </span>
      )}
      {status === 'error' && (
        <div className={styles.error} role="alert" data-tour="error-banner">
          <span>Something went wrong: {error}</span>
          <button type="button" className={styles.retry} onClick={onRetry}>
            Retry
          </button>
        </div>
      )}
      <LiveRegion />
    </div>
  );
}
