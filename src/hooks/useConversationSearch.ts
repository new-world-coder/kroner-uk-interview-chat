import { useEffect, useRef, useState } from 'react';
import type { Conversation } from '../lib/types';

export const SEARCH_DEBOUNCE_MS = 300;

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

function isConversation(value: unknown): value is Conversation {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === 'string' && typeof v.title === 'string' && typeof v.snippet === 'string';
}

function parseResults(body: unknown): Conversation[] {
  if (typeof body !== 'object' || body === null || !('results' in body) || !Array.isArray(body.results)) {
    throw new Error('Malformed search response');
  }
  return body.results.filter(isConversation);
}

export interface SearchState {
  results: Conversation[];
  loading: boolean;
  error: string | null;
  /** Responses that arrived after a newer request had been issued, and were dropped. */
  staleDiscarded: number;
  inFlight: number;
}

/**
 * Debounced search with a request sequence guard. We deliberately do not abort older
 * requests: aborting hides the race instead of handling it, and the guard also covers
 * sources that cannot be aborted. Each response checks its sequence number against the
 * latest issued one, so a slow early query can never overwrite a faster later one.
 */
export function useConversationSearch(query: string, slow: boolean): SearchState {
  const debounced = useDebouncedValue(query.trim(), SEARCH_DEBOUNCE_MS);
  const latestSeq = useRef(0);
  const [state, setState] = useState<SearchState>({
    results: [],
    loading: true,
    error: null,
    staleDiscarded: 0,
    inFlight: 0,
  });

  const latestKey = useRef('');

  useEffect(() => {
    const seq = ++latestSeq.current;
    const params = new URLSearchParams({ q: debounced });
    if (slow) params.set('slow', '1');
    const key = params.toString();
    latestKey.current = key;
    setState((s) => ({ ...s, loading: true, inFlight: s.inFlight + 1 }));

    fetch(`/api/conversations?${key}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(`Search failed with status ${res.status}`);
        const body: unknown = await res.json();
        return parseResults(body);
      })
      .then(
        (results) => settle(seq, { results, error: null }),
        (err: unknown) => settle(seq, { results: [], error: err instanceof Error ? err.message : 'Search failed' }),
      );

    function settle(requestSeq: number, outcome: Pick<SearchState, 'results' | 'error'>): void {
      setState((s) => {
        const inFlight = s.inFlight - 1;
        if (requestSeq !== latestSeq.current) {
          // A superseded request for the same params is a StrictMode effect replay, not a race.
          const raced = key !== latestKey.current;
          return { ...s, inFlight, staleDiscarded: s.staleDiscarded + (raced ? 1 : 0) };
        }
        return { ...s, ...outcome, inFlight, loading: false };
      });
    }
  }, [debounced, slow]);

  return state;
}
