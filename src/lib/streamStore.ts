import type { ChatSnapshot, CompletedTurn, Message, StreamStats } from './types';

/**
 * Minimum gap between publishes while tokens are streaming. 60ms is roughly every
 * fourth frame at 60Hz: fast enough to feel live, slow enough that a 25ms token
 * cadence collapses into batches of two or three tokens per React commit.
 */
export const FLUSH_INTERVAL_MS = 60;

export interface Scheduler {
  requestFrame: (cb: () => void) => number;
  cancelFrame: (id: number) => void;
  now: () => number;
}

const browserScheduler: Scheduler = {
  requestFrame: (cb) => requestAnimationFrame(() => cb()),
  cancelFrame: (id) => cancelAnimationFrame(id),
  now: () => performance.now(),
};

const EMPTY: ChatSnapshot = { messages: [], status: 'idle', error: null, lastTurn: null };

let idCounter = 0;
export const createId = (prefix: string): string => `${prefix}-${Date.now().toString(36)}-${++idCounter}`;

export function createStreamStore(scheduler: Scheduler = browserScheduler, flushIntervalMs = FLUSH_INTERVAL_MS) {
  let snapshot: ChatSnapshot = EMPTY;
  let pending = '';
  let frameId: number | null = null;
  let lastFlushAt = -Infinity;
  let turnSeq = 0;
  const stats: StreamStats = { tokensReceived: 0, tokensBuffered: 0, flushes: 0 };
  const listeners = new Set<() => void>();

  function publish(next: ChatSnapshot): void {
    snapshot = next;
    listeners.forEach((l) => l());
  }

  /** Returns a messages array where only the streaming message is a new object. */
  function patchStreaming(patch: Partial<Pick<Message, 'content' | 'status'>>): readonly Message[] {
    const last = snapshot.messages[snapshot.messages.length - 1];
    if (!last || last.status !== 'streaming') return snapshot.messages;
    return [...snapshot.messages.slice(0, -1), { ...last, ...patch }];
  }

  function streamingContent(): string {
    const last = snapshot.messages[snapshot.messages.length - 1];
    return last && last.status === 'streaming' ? last.content : '';
  }

  function flushNow(): void {
    if (frameId !== null) scheduler.cancelFrame(frameId);
    frameId = null;
    if (pending === '') return;
    const content = streamingContent() + pending;
    pending = '';
    stats.tokensBuffered = 0;
    stats.flushes += 1;
    lastFlushAt = scheduler.now();
    publish({ ...snapshot, messages: patchStreaming({ content }) });
  }

  function tick(): void {
    frameId = null;
    if (scheduler.now() - lastFlushAt >= flushIntervalMs) flushNow();
    else frameId = scheduler.requestFrame(tick);
  }

  function endTurn(outcome: CompletedTurn['outcome'], error: string | null): void {
    flushNow();
    const status = outcome === 'done' ? 'done' : outcome;
    const text = streamingContent();
    publish({
      messages: patchStreaming({ status }),
      status: outcome === 'error' ? 'error' : 'idle',
      error,
      lastTurn: { seq: ++turnSeq, outcome, text },
    });
  }

  return {
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: (): ChatSnapshot => snapshot,
    getStats: (): Readonly<StreamStats> => ({ ...stats }),
    flushIntervalMs,

    /** Adds the user's message and an empty streaming assistant message in one publish. */
    beginTurn(userText: string | null): void {
      const added: Message[] = [];
      if (userText !== null) added.push({ id: createId('u'), role: 'user', content: userText, status: 'done' });
      added.push({ id: createId('a'), role: 'assistant', content: '', status: 'streaming' });
      publish({ ...snapshot, messages: [...snapshot.messages, ...added], status: 'streaming', error: null });
    },
    appendToken(token: string): void {
      if (snapshot.status !== 'streaming') return;
      pending += token;
      stats.tokensReceived += 1;
      stats.tokensBuffered += 1;
      if (frameId === null) frameId = scheduler.requestFrame(tick);
    },
    finalise: (): void => endTurn('done', null),
    cancel(): void {
      if (snapshot.status === 'streaming') endTurn('stopped', null);
    },
    fail(message: string): void {
      if (snapshot.status === 'streaming') endTurn('error', message);
    },
    /** Drops the failed assistant reply so Retry can re-send the last user message. */
    clearError(): void {
      const last = snapshot.messages[snapshot.messages.length - 1];
      const messages = last?.status === 'error' ? snapshot.messages.slice(0, -1) : snapshot.messages;
      publish({ ...snapshot, messages, status: 'idle', error: null });
    },
    addMessages(messages: readonly Message[]): void {
      publish({ ...snapshot, messages: [...snapshot.messages, ...messages] });
    },
    resetStats(): void {
      Object.assign(stats, { tokensReceived: 0, tokensBuffered: pending ? stats.tokensBuffered : 0, flushes: 0 });
    },
    reset(): void {
      if (frameId !== null) scheduler.cancelFrame(frameId);
      frameId = null;
      pending = '';
      lastFlushAt = -Infinity;
      Object.assign(stats, { tokensReceived: 0, tokensBuffered: 0, flushes: 0 });
      publish(EMPTY);
    },
  };
}

export type StreamStore = ReturnType<typeof createStreamStore>;
