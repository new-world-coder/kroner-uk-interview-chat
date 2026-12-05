import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';

export const PIN_THRESHOLD_PX = 40;

export interface PinnedScroll {
  pinned: boolean;
  unseen: number;
  onScroll: () => void;
  jumpToLatest: () => void;
}

/**
 * Follows the newest content only while the user is within PIN_THRESHOLD_PX of the
 * bottom. The pinned flag lives in a ref so the layout effect reads the current value
 * without waiting for a re-render; state mirrors it only to drive the pill.
 */
export function usePinnedScroll(containerRef: RefObject<HTMLElement>, messageCount: number): PinnedScroll {
  const pinnedRef = useRef(true);
  const lastCount = useRef(messageCount);
  const [pinned, setPinned] = useState(true);
  const [unseen, setUnseen] = useState(0);

  // No dependency list: any commit can change scrollHeight (a flush, a measured row).
  useLayoutEffect(() => {
    const el = containerRef.current;
    const added = messageCount - lastCount.current;
    lastCount.current = messageCount;
    if (!el) return;
    if (pinnedRef.current) el.scrollTop = el.scrollHeight;
    else if (added > 0) setUnseen((n) => n + added);
  });

  const setPin = useCallback((value: boolean) => {
    pinnedRef.current = value;
    setPinned(value);
    if (value) setUnseen(0);
  }, []);

  const onScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= PIN_THRESHOLD_PX;
    if (atBottom !== pinnedRef.current) setPin(atBottom);
  }, [containerRef, setPin]);

  const jumpToLatest = useCallback(() => {
    setPin(true);
    const el = containerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [containerRef, setPin]);

  return { pinned, unseen, onScroll, jumpToLatest };
}
