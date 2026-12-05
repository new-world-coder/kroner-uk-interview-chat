import { memo } from 'react';
import { useRenderCount } from '../lib/renderCounter';
import type { Message } from '../lib/types';
import { Markdown } from './Markdown';
import styles from './MessageItem.module.css';

export interface MessageItemProps {
  message: Message;
  /** Stable callback ref from the windowing hook; identity is irrelevant to output. */
  measureRef: (el: HTMLElement | null) => void;
}

export const messageRenderKey = (id: string): string => `Message ${id}`;
export const STREAMING_RENDER_KEY = 'Streaming message';

function MessageItemView({ message, measureRef }: MessageItemProps) {
  const isStreaming = message.status === 'streaming';
  const renders = useRenderCount(messageRenderKey(message.id), isStreaming ? STREAMING_RENDER_KEY : null);
  const isAssistant = message.role === 'assistant';
  return (
    <li
      ref={measureRef}
      data-key={message.id}
      data-message-id={message.id}
      data-status={message.status}
      className={`${styles.item} ${isAssistant ? styles.assistant : styles.user}`}
    >
      <div className={styles.meta}>
        <span className={styles.role}>{isAssistant ? 'Assistant' : 'You'}</span>
        {message.status === 'stopped' && <span className={styles.stopped}>stopped</span>}
        {message.status === 'error' && <span className={styles.failed}>failed</span>}
        {/* Always rendered and shown via CSS, so toggling the overlay is not itself a re-render. */}
        <span className={styles.renders} data-testid="render-badge" aria-hidden="true">
          renders: {renders}
        </span>
      </div>
      {isAssistant ? (
        <Markdown source={message.content} />
      ) : (
        <p className={styles.userText}>{message.content}</p>
      )}
      {isStreaming && <span className={styles.caret} aria-hidden="true" />}
    </li>
  );
}

/**
 * Messages are immutable and the store only replaces the streaming one, so reference
 * equality on `message` is exact. `measureRef` is deliberately ignored: it is stable,
 * and comparing it would only add a way to accidentally re-render all of history.
 */
export const MessageItem = memo(MessageItemView, (prev, next) => prev.message === next.message);
