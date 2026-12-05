import { useCallback, useMemo, useRef, type ReactNode } from 'react';
import { usePinnedScroll } from '../hooks/usePinnedScroll';
import { useWindowing } from '../hooks/useWindowing';
import { useRenderCount } from '../lib/renderCounter';
import { useStoreSelector } from '../lib/storeContext';
import { MessageItem } from './MessageItem';
import styles from './Transcript.module.css';

interface TranscriptProps {
  showRenderCounts: boolean;
  empty: ReactNode;
}

export function Transcript({ showRenderCounts, empty }: TranscriptProps) {
  useRenderCount('Transcript');
  const messages = useStoreSelector((s) => s.messages);
  const keys = useMemo(() => messages.map((m) => m.id), [messages]);
  const containerRef = useRef<HTMLDivElement>(null);
  const pin = usePinnedScroll(containerRef, messages.length);
  const win = useWindowing(containerRef, keys);

  const { onScroll: pinScroll } = pin;
  const { onScroll: windowScroll } = win;
  const onScroll = useCallback(() => {
    pinScroll();
    windowScroll();
  }, [pinScroll, windowScroll]);

  const visible = messages.slice(win.start, win.end);
  return (
    <div className={styles.wrapper}>
      <div
        ref={containerRef}
        className={styles.scroller}
        onScroll={onScroll}
        data-tour="transcript"
        data-windowed={messages.length !== visible.length}
        data-show-renders={showRenderCounts}
        role="region"
        aria-label={`Conversation transcript, ${messages.length} messages`}
        tabIndex={0}
      >
        {messages.length === 0 ? (
          empty
        ) : (
          <>
            <div style={{ height: win.padTop }} aria-hidden="true" />
            <ol className={styles.list}>
              {visible.map((message) => (
                <MessageItem key={message.id} message={message} measureRef={win.measureRef} />
              ))}
            </ol>
            <div style={{ height: win.padBottom }} aria-hidden="true" />
          </>
        )}
      </div>
      {messages.length > 0 && messages.length !== visible.length && (
        <p className={styles.windowInfo} aria-hidden="true">
          rendering {visible.length} of {messages.length}
        </p>
      )}
      {!pin.pinned && (
        <button type="button" className={styles.pill} onClick={pin.jumpToLatest}>
          Jump to latest{pin.unseen > 0 ? ` (${pin.unseen} new)` : ''}
        </button>
      )}
    </div>
  );
}
