import { useEffect, useState } from 'react';
import { renderCounter } from '../lib/renderCounter';
import { useStreamStore } from '../lib/storeContext';
import { messageRenderKey, STREAMING_RENDER_KEY } from './MessageItem';
import styles from './DevOverlay.module.css';

const POLL_MS = 200;
const RECENT_MESSAGES = 6;

interface DevOverlayProps {
  debug: boolean;
  onInsertMalicious: () => void;
  onSeed: () => void;
}

/**
 * Polls instead of subscribing: a subscription would make the overlay re-render on
 * every flush and every recorded commit, which is exactly the cost it is measuring.
 */
export function DevOverlay({ debug, onInsertMalicious, onSeed }: DevOverlayProps) {
  const store = useStreamStore();
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), POLL_MS);
    return () => clearInterval(id);
  }, []);

  const stats = store.getStats();
  const messages = store.getSnapshot().messages;
  const streamingCommits = renderCounter.get(STREAMING_RENDER_KEY);
  const ratio = streamingCommits > 0 ? (stats.tokensReceived / streamingCommits).toFixed(1) : '—';
  const recent = messages.slice(-RECENT_MESSAGES).map((m, i, arr) => ({
    label: `#${messages.length - arr.length + i + 1} ${m.role}${m.status === 'streaming' ? ' (streaming)' : ''}`,
    count: renderCounter.get(messageRenderKey(m.id)),
    streaming: m.status === 'streaming',
  }));
  const components = ['Transcript', 'Composer', 'ConversationSearch'];

  return (
    <aside className={styles.overlay} aria-label="Developer overlay" data-tour="dev-overlay">
      <header className={styles.header}>
        <h2 className={styles.heading}>Developer overlay</h2>
        <kbd className={styles.kbd}>d</kbd>
      </header>

      <dl className={styles.stats} data-tour="buffer-stats">
        <dt>Flush interval</dt>
        <dd data-testid="flush-interval">{store.flushIntervalMs} ms</dd>
        <dt>Tokens received</dt>
        <dd data-testid="tokens-received">{stats.tokensReceived}</dd>
        <dt>Buffered now</dt>
        <dd>{stats.tokensBuffered}</dd>
        <dt>Flushes published</dt>
        <dd>{stats.flushes}</dd>
        <dt>Renders committed (streaming message)</dt>
        <dd data-testid="renders-committed">{streamingCommits}</dd>
        <dt>Tokens per commit</dt>
        <dd>{ratio}</dd>
      </dl>

      <table className={styles.table} data-tour="render-counts">
        <caption className={styles.caption}>Commits per component</caption>
        <tbody>
          {components.map((name) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{renderCounter.get(name)}</td>
            </tr>
          ))}
          {recent.map((r) => (
            <tr key={r.label} className={r.streaming ? styles.hot : undefined}>
              <th scope="row">Message {r.label}</th>
              <td>{r.count}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className={styles.actions}>
        <button
          type="button"
          onClick={() => {
            renderCounter.reset();
            store.resetStats();
          }}
        >
          Reset counters
        </button>
        <button type="button" onClick={onSeed}>
          Add 60 messages
        </button>
        {debug && (
          <button type="button" onClick={onInsertMalicious}>
            Insert malicious sample
          </button>
        )}
      </div>
    </aside>
  );
}
