import { useCallback, useMemo, useRef, useState } from 'react';
import { Composer } from './components/Composer';
import { ConversationSearch } from './components/ConversationSearch';
import { DevOverlay } from './components/DevOverlay';
import { EmptyState } from './components/EmptyState';
import { StatusBar } from './components/StatusBar';
import { Transcript } from './components/Transcript';
import { useChat } from './hooks/useChat';
import { useHotkeys } from './hooks/useHotkeys';
import { readFlag } from './lib/flags';
import { MALICIOUS_SAMPLE, SUGGESTED_PROMPTS, seedMessages } from './lib/samples';
import { useStoreSelector, useStreamStore } from './lib/storeContext';
import { TourHighlight } from './tour/TourHighlight';
import { TourPanel } from './tour/TourPanel';
import { TOUR_STOPS, type TourActionId } from './tour/stops';
import { useTour } from './tour/useTour';
import styles from './App.module.css';

export function App() {
  const store = useStreamStore();
  const chat = useChat(store);
  const tour = useTour(TOUR_STOPS.length);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const tourButtonRef = useRef<HTMLButtonElement>(null);
  const [devOpen, setDevOpen] = useState(false);
  const [slowSearch, setSlowSearch] = useState(() => readFlag('slowSearch'));
  const debug = useMemo(() => readFlag('debug'), []);
  const streaming = useStoreSelector((s) => s.status === 'streaming');

  const stop = tour.index === null ? undefined : TOUR_STOPS[tour.index];
  const tourOpen = stop !== undefined;
  const showDev = devOpen || stop?.needsDevOverlay === true;

  const focusComposer = useCallback(() => composerRef.current?.focus(), []);
  const sendAndFocus = useCallback(
    (text: string) => {
      chat.send(text);
      focusComposer();
    },
    [chat, focusComposer],
  );
  const retryAndFocus = useCallback(() => {
    chat.retry();
    focusComposer();
  }, [chat, focusComposer]);

  const insertMalicious = useCallback(() => {
    if (!store.getSnapshot().messages.some((m) => m.id === MALICIOUS_SAMPLE.id)) store.addMessages([MALICIOUS_SAMPLE]);
  }, [store]);
  const seed = useCallback(() => store.addMessages(seedMessages(60)), [store]);

  // Tour actions leave focus in the tour panel so keyboard users can keep navigating.
  const tourActions = useMemo<Record<TourActionId, () => void>>(
    () => ({
      seed,
      sendPrompt: () => chat.send(SUGGESTED_PROMPTS[0]),
      failAndSend: () => {
        chat.armFailure();
        chat.send(SUGGESTED_PROMPTS[1]);
      },
      slowSearch: () => setSlowSearch(true),
      malicious: insertMalicious,
    }),
    [chat, seed, insertMalicious],
  );

  const closeTour = useCallback(() => {
    tour.close();
    tourButtonRef.current?.focus();
  }, [tour]);

  useHotkeys({
    tourOpen,
    toggleDev: () => setDevOpen((v) => !v),
    toggleTour: tour.toggle,
    next: tour.next,
    prev: tour.prev,
    closeTour,
  });

  return (
    <div className={styles.app} data-side={showDev || tourOpen}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Agent Chat</h1>
          <p className={styles.subtitle}>Streaming LLM-style replies without wrecking the render path</p>
        </div>
        <div className={styles.corner}>
          <button type="button" aria-pressed={showDev} onClick={() => setDevOpen((v) => !v)}>
            Dev overlay <kbd>d</kbd>
          </button>
          <button
            type="button"
            ref={tourButtonRef}
            className={styles.tourButton}
            aria-pressed={tourOpen}
            onClick={tourOpen ? closeTour : () => tour.open(0)}
          >
            Demo Tour <kbd>t</kbd>
          </button>
        </div>
      </header>

      <aside className={styles.sidebar}>
        <ConversationSearch slow={slowSearch} onSlowChange={setSlowSearch} />
      </aside>

      <main className={styles.main}>
        <Transcript showRenderCounts={showDev} empty={<EmptyState onPick={sendAndFocus} />} />
        <StatusBar onRetry={retryAndFocus} />
        <Composer streaming={streaming} inputRef={composerRef} onSend={chat.send} onCancel={chat.cancel} />
      </main>

      {(showDev || tourOpen) && (
        <div className={styles.side}>
          {showDev && <DevOverlay debug={debug} onInsertMalicious={insertMalicious} onSeed={seed} />}
          {tour.index !== null && <TourPanel index={tour.index} tour={tour} actions={tourActions} debug={debug} />}
        </div>
      )}
      {stop && tour.index !== null && <TourHighlight key={tour.index} stop={stop} number={tour.index + 1} />}
    </div>
  );
}
