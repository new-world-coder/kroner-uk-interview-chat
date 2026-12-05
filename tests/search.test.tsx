import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ConversationSearch } from '../src/components/ConversationSearch';
import { SEARCH_DEBOUNCE_MS } from '../src/hooks/useConversationSearch';
import { jsonResponse, requestUrl } from './helpers';

const conversation = (title: string) => ({ id: title, title, snippet: `${title} snippet`, updatedAt: '' });

describe('conversation search', () => {
  it('fires a single request for a fast burst of keystrokes', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const q = new URL(requestUrl(input), 'http://x').searchParams.get('q') ?? '';
      return Promise.resolve(jsonResponse({ results: [conversation(`match ${q}`)] }));
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<ConversationSearch slow={false} onSlowChange={() => undefined} />);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const input = screen.getByLabelText('Search conversations');
    for (const value of ['r', 're', 'ret', 'retr', 'retry']) {
      fireEvent.change(input, { target: { value } });
      act(() => vi.advanceTimersByTime(50));
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(requestUrl(fetchMock.mock.calls[1]?.[0] ?? '')).toContain('q=retry');
    expect(screen.getByText('match retry')).toBeInTheDocument();
  });

  it('never lets a slow earlier response overwrite a faster later one', async () => {
    vi.useFakeTimers();
    const pending = new Map<string, (r: Response) => void>();
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        const q = new URL(requestUrl(input), 'http://x').searchParams.get('q') ?? '';
        return new Promise<Response>((resolve) => pending.set(q, resolve));
      }),
    );
    render(<ConversationSearch slow onSlowChange={() => undefined} />);
    const input = screen.getByLabelText('Search conversations');
    await act(async () => pending.get('')?.(jsonResponse({ results: [] })));

    fireEvent.change(input, { target: { value: 'ab' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
    });
    fireEvent.change(input, { target: { value: 'abc' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
    });

    await act(async () => pending.get('abc')?.(jsonResponse({ results: [conversation('fresh result')] })));
    await act(async () => pending.get('ab')?.(jsonResponse({ results: [conversation('stale result')] })));

    expect(screen.getByText('fresh result')).toBeInTheDocument();
    expect(screen.queryByText('stale result')).not.toBeInTheDocument();
    expect(screen.getByTestId('search-stats')).toHaveTextContent('1 stale discarded');
  });
});
