import { useCallback, useMemo, useRef } from 'react';
import { streamChat } from '../lib/chatClient';
import { readFlag } from '../lib/flags';
import type { StreamStore } from '../lib/streamStore';

export interface ChatActions {
  send: (text: string) => boolean;
  cancel: () => void;
  retry: () => void;
  armFailure: () => void;
}

export function useChat(store: StreamStore): ChatActions {
  const controllerRef = useRef<AbortController | null>(null);
  // Consumed by the next request only, so Retry after a simulated failure succeeds.
  const failNextRef = useRef(readFlag('fail'));

  const run = useCallback(
    async (userText: string | null) => {
      const history = store
        .getSnapshot()
        .messages.filter((m) => m.status !== 'error' && m.content !== '')
        .map(({ role, content }) => ({ role, content }));
      const messages = userText === null ? history : [...history, { role: 'user' as const, content: userText }];
      store.beginTurn(userText);

      const controller = new AbortController();
      controllerRef.current = controller;
      const simulateFailure = failNextRef.current;
      failNextRef.current = false;
      try {
        await streamChat({ messages, signal: controller.signal, onToken: store.appendToken, simulateFailure });
        store.finalise();
      } catch (err) {
        if (controller.signal.aborted) store.cancel();
        else store.fail(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        if (controllerRef.current === controller) controllerRef.current = null;
      }
    },
    [store],
  );

  const send = useCallback(
    (text: string): boolean => {
      const trimmed = text.trim();
      if (trimmed === '' || store.getSnapshot().status === 'streaming') return false;
      void run(trimmed);
      return true;
    },
    [run, store],
  );

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    // Mark the turn stopped immediately rather than waiting for the fetch to reject.
    store.cancel();
  }, [store]);

  const retry = useCallback(() => {
    const { messages, status } = store.getSnapshot();
    if (status !== 'error' || !messages.some((m) => m.role === 'user')) return;
    store.clearError();
    void run(null);
  }, [run, store]);

  const armFailure = useCallback(() => {
    failNextRef.current = true;
  }, []);

  return useMemo(() => ({ send, cancel, retry, armFailure }), [send, cancel, retry, armFailure]);
}
