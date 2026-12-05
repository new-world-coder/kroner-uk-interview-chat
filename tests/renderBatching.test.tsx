import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { messageRenderKey } from '../src/components/MessageItem';
import { Transcript } from '../src/components/Transcript';
import { renderCounter } from '../src/lib/renderCounter';
import { seedMessages } from '../src/lib/samples';
import { StreamStoreProvider } from '../src/lib/storeContext';
import { createStreamStore, FLUSH_INTERVAL_MS } from '../src/lib/streamStore';
import { createManualScheduler } from './helpers';

const TOKENS = 120;
const TOKEN_GAP_MS = 25;

describe('token buffering', () => {
  it('commits far fewer renders than tokens and never re-renders history', () => {
    const clock = createManualScheduler();
    const store = createStreamStore(clock.scheduler);
    store.addMessages(seedMessages(6));
    store.beginTurn('Stream something long');

    render(
      <StreamStoreProvider store={store}>
        <Transcript showRenderCounts={false} empty={null} />
      </StreamStoreProvider>,
    );
    const record = vi.spyOn(renderCounter, 'record');
    const streamingId = store.getSnapshot().messages.at(-1)?.id ?? '';

    for (let i = 0; i < TOKENS; i += 1) {
      act(() => {
        store.appendToken(`w${i} `);
        clock.advance(TOKEN_GAP_MS);
        clock.runFrame();
      });
    }
    act(() => store.finalise());

    const rendersOf = (pred: (name: string) => boolean) => record.mock.calls.filter(([name]) => pred(name)).length;
    const streamingRenders = rendersOf((n) => n === messageRenderKey(streamingId));
    const historyRenders = rendersOf((n) => n.startsWith('Message seed') || n.startsWith('Message u-'));

    // At 25ms per token and a 60ms flush interval, roughly one commit per three tokens.
    expect(streamingRenders).toBeGreaterThan(1);
    expect(streamingRenders).toBeLessThan(TOKENS / 2);
    expect(rendersOf((n) => n === 'Transcript')).toBeLessThan(TOKENS / 2);
    expect(historyRenders).toBe(0);

    const stats = store.getStats();
    expect(stats.tokensReceived).toBe(TOKENS);
    expect(stats.flushes).toBeLessThanOrEqual(Math.ceil((TOKENS * TOKEN_GAP_MS) / FLUSH_INTERVAL_MS) + 1);
    expect(screen.getByText(/w0 w1 w2/)).toBeInTheDocument();
    expect(screen.getByText(/w119/)).toBeInTheDocument();
  });

  it('publishes nothing between flushes, however many tokens arrive', () => {
    const clock = createManualScheduler();
    const store = createStreamStore(clock.scheduler);
    store.beginTurn('hi');
    const listener = vi.fn();
    store.subscribe(listener);

    for (let i = 0; i < 50; i += 1) store.appendToken('x');
    expect(listener).not.toHaveBeenCalled();

    clock.runFrame();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().messages.at(-1)?.content).toBe('x'.repeat(50));
  });
});
