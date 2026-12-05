import { SUGGESTED_PROMPTS } from '../lib/samples';
import styles from './EmptyState.module.css';

export function EmptyState({ onPick }: { onPick: (prompt: string) => void }) {
  return (
    <div className={styles.empty}>
      <h2 className={styles.title}>Start a conversation</h2>
      <p className={styles.lede}>Replies stream from a local mock server. Try one of these:</p>
      <ul className={styles.list}>
        {SUGGESTED_PROMPTS.map((prompt) => (
          <li key={prompt}>
            <button type="button" className={styles.prompt} onClick={() => onPick(prompt)}>
              {prompt}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
