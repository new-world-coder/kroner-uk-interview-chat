import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { StreamStoreProvider } from '../src/lib/storeContext';
import { createStreamStore } from '../src/lib/streamStore';
import { jsonResponse, requestUrl } from './helpers';

/** A chat stream that sends a few tokens and then hangs until the request is aborted. */
function stubHangingStream() {
  const signals: AbortSignal[] = [];
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    if (requestUrl(input).startsWith('/api/conversations')) return Promise.resolve(jsonResponse({ results: [] }));
    const signal = init?.signal;
    if (!signal) throw new Error('chat request must be abortable');
    signals.push(signal);
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const token of ['Partial', ' answer', ' so', ' far']) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ token })}\n\n`));
        }
        signal.addEventListener('abort', () => controller.error(new DOMException('Aborted', 'AbortError')));
      },
    });
    return Promise.resolve(new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
  });
  vi.stubGlobal('fetch', fetchMock);
  return { signals };
}

describe('cancel', () => {
  it('aborts the fetch and keeps the partial reply marked stopped', async () => {
    const { signals } = stubHangingStream();
    render(
      <StreamStoreProvider store={createStreamStore()}>
        <App />
      </StreamStoreProvider>,
    );

    const input = screen.getByLabelText('Message');
    fireEvent.change(input, { target: { value: 'Tell me something' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(screen.getByText('Partial answer so far')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(signals).toHaveLength(1);
    expect(signals[0]?.aborted).toBe(true);
    expect(screen.getByText('Partial answer so far')).toBeInTheDocument();
    expect(screen.getByText('stopped')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(document.activeElement).toBe(input);
    await waitFor(() => expect(screen.getByText('Reply stopped · 4 words kept')).toBeInTheDocument());
  });

  it('ignores a whitespace-only message', () => {
    const fetchMock = vi.fn((_input: RequestInfo | URL) => Promise.resolve(jsonResponse({ results: [] })));
    vi.stubGlobal('fetch', fetchMock);
    render(<App />);
    const input = screen.getByLabelText('Message');
    fireEvent.change(input, { target: { value: '   \n  ' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    expect(fetchMock.mock.calls.some(([url]) => requestUrl(url).startsWith('/api/chat'))).toBe(false);
  });
});
