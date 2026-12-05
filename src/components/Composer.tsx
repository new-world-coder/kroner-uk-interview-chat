import { memo, useState, type FormEvent, type KeyboardEvent, type RefObject } from 'react';
import { useRenderCount } from '../lib/renderCounter';
import styles from './Composer.module.css';

interface ComposerProps {
  streaming: boolean;
  inputRef: RefObject<HTMLTextAreaElement>;
  onSend: (text: string) => boolean;
  onCancel: () => void;
}

function ComposerView({ streaming, inputRef, onSend, onCancel }: ComposerProps) {
  useRenderCount('Composer');
  const [draft, setDraft] = useState('');
  const blank = draft.trim() === '';
  const canSend = !blank && !streaming;

  const submit = () => {
    if (canSend && onSend(draft)) setDraft('');
    inputRef.current?.focus();
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  const cancel = () => {
    onCancel();
    inputRef.current?.focus();
  };

  return (
    <form className={styles.composer} onSubmit={onSubmit} data-tour="composer" aria-label="Message composer">
      <label htmlFor="composer-input" className="sr-only">
        Message
      </label>
      <textarea
        id="composer-input"
        ref={inputRef}
        className={styles.input}
        value={draft}
        rows={2}
        placeholder="Ask something… (Enter to send, Shift+Enter for a new line)"
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
        aria-describedby="composer-hint"
      />
      <div className={styles.actions}>
        <span id="composer-hint" className={styles.hint}>
          {streaming ? 'Streaming… Cancel keeps the partial reply.' : blank && draft !== '' ? 'Message is only whitespace.' : 'Enter sends · Shift+Enter adds a line'}
        </span>
        {streaming && (
          <button type="button" className={styles.cancel} onClick={cancel} data-tour="cancel">
            Cancel
          </button>
        )}
        <button type="submit" className={styles.send} disabled={!canSend}>
          Send
        </button>
      </div>
    </form>
  );
}

export const Composer = memo(ComposerView);
