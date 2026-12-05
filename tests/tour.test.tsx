import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { TOUR_STOPS } from '../src/tour/stops';
import { readTourHash } from '../src/tour/useTour';
import { jsonResponse } from './helpers';

describe('demo tour', () => {
  it('parses deep links and rejects out-of-range stops', () => {
    expect(readTourHash('#tour/4', 8)).toBe(3);
    expect(readTourHash('#tour/9', 8)).toBeNull();
    expect(readTourHash('#other', 8)).toBeNull();
  });

  it('has eight stops, each fully described', () => {
    expect(TOUR_STOPS).toHaveLength(8);
    for (const stop of TOUR_STOPS) {
      expect(stop.title && stop.explanation && stop.why && stop.selector).toBeTruthy();
    }
  });

  it('opens from a deep link, moves with arrow keys and updates the hash', () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(jsonResponse({ results: [] }))));
    window.history.replaceState(null, '', '/#tour/4');
    render(<App />);

    expect(screen.getByText(`Stop 4 of 8: ${TOUR_STOPS[3]?.title}`)).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(window.location.hash).toBe('#tour/5');
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(window.location.hash).toBe('#tour/3');

    fireEvent.click(screen.getByRole('button', { name: /Safe markdown rendering/ }));
    expect(window.location.hash).toBe('#tour/7');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(window.location.hash).toBe('');
    expect(document.activeElement).toHaveAccessibleName(/Demo Tour/);
  });

  it('toggles the developer overlay with the d key, but not while typing', () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(jsonResponse({ results: [] }))));
    render(<App />);
    expect(screen.queryByLabelText('Developer overlay')).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByLabelText('Message'), { key: 'd' });
    expect(screen.queryByLabelText('Developer overlay')).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'd' });
    expect(screen.getByLabelText('Developer overlay')).toBeInTheDocument();
    expect(screen.getByTestId('flush-interval')).toHaveTextContent('60 ms');
  });
});
