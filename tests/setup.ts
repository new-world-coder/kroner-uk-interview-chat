import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { renderCounter } from '../src/lib/renderCounter';

afterEach(() => {
  cleanup();
  renderCounter.reset();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});
