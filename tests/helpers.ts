import type { Scheduler } from '../src/lib/streamStore';

/** A hand-cranked requestAnimationFrame + clock so render batching is deterministic. */
export function createManualScheduler() {
  let now = 0;
  let nextId = 1;
  const frames = new Map<number, () => void>();
  const scheduler: Scheduler = {
    requestFrame(cb) {
      const id = nextId++;
      frames.set(id, cb);
      return id;
    },
    cancelFrame(id) {
      frames.delete(id);
    },
    now: () => now,
  };
  return {
    scheduler,
    advance(ms: number) {
      now += ms;
    },
    runFrame() {
      const due = [...frames.values()];
      frames.clear();
      due.forEach((cb) => cb());
    },
  };
}

export function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

export const requestUrl = (input: RequestInfo | URL): string =>
  typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
