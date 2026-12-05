import { useEffect, useRef } from 'react';

export interface HotkeyHandlers {
  tourOpen: boolean;
  toggleDev: () => void;
  toggleTour: () => void;
  next: () => void;
  prev: () => void;
  closeTour: () => void;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/** Single-letter shortcuts are ignored while typing so "d" and "t" still reach the composer. */
export function useHotkeys(handlers: HotkeyHandlers): void {
  const latest = useRef(handlers);
  latest.current = handlers;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const h = latest.current;
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape' && h.tourOpen) {
        h.closeTour();
        return;
      }
      if (isTypingTarget(e.target)) return;
      if (e.key === 'd') h.toggleDev();
      else if (e.key === 't') h.toggleTour();
      else if (h.tourOpen && e.key === 'ArrowRight') h.next();
      else if (h.tourOpen && e.key === 'ArrowLeft') h.prev();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
