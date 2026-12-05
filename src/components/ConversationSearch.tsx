import { useState } from 'react';
import { useConversationSearch } from '../hooks/useConversationSearch';
import { useRenderCount } from '../lib/renderCounter';
import styles from './ConversationSearch.module.css';

interface ConversationSearchProps {
  slow: boolean;
  onSlowChange: (slow: boolean) => void;
}

export function ConversationSearch({ slow, onSlowChange }: ConversationSearchProps) {
  useRenderCount('ConversationSearch');
  const [query, setQuery] = useState('');
  const { results, loading, error, staleDiscarded, inFlight } = useConversationSearch(query, slow);

  return (
    <section className={styles.search} aria-label="Conversations">
      <div data-tour="search" className={styles.controls}>
        <label htmlFor="conversation-search" className={styles.label}>
          Search conversations
        </label>
        <input
          id="conversation-search"
          type="search"
          className={styles.input}
          value={query}
          placeholder="Title or snippet…"
          onChange={(e) => setQuery(e.target.value)}
          aria-controls="conversation-results"
        />
        <label className={styles.toggle}>
          <input type="checkbox" checked={slow} onChange={(e) => onSlowChange(e.target.checked)} />
          Simulate out-of-order responses
        </label>
        <p className={styles.stats} data-testid="search-stats">
          {inFlight > 0 ? `${inFlight} in flight · ` : ''}
          {staleDiscarded} stale discarded
        </p>
      </div>
      <p className="sr-only" aria-live="polite">
        {loading ? '' : `${results.length} conversations found`}
      </p>
      {error && <p className={styles.error}>{error}</p>}
      <ul id="conversation-results" className={styles.results} aria-busy={loading}>
        {results.map((c) => (
          <li key={c.id} className={styles.result}>
            <span className={styles.title}>{c.title}</span>
            <span className={styles.snippet}>{c.snippet}</span>
          </li>
        ))}
        {!loading && results.length === 0 && !error && <li className={styles.none}>No matches</li>}
      </ul>
    </section>
  );
}
