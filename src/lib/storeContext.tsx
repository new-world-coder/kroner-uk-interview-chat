import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import { createStreamStore, type StreamStore } from './streamStore';
import type { ChatSnapshot } from './types';

export const chatStore = createStreamStore();

const StreamStoreContext = createContext<StreamStore>(chatStore);

export function StreamStoreProvider({ store, children }: { store: StreamStore; children: ReactNode }) {
  return <StreamStoreContext.Provider value={store}>{children}</StreamStoreContext.Provider>;
}

export const useStreamStore = (): StreamStore => useContext(StreamStoreContext);

/**
 * Subscribes to one slice of the store. Selectors must return a primitive or an
 * existing reference so useSyncExternalStore can bail out when the slice is unchanged;
 * that is what keeps the composer and status bar from re-rendering on every flush.
 */
export function useStoreSelector<T>(selector: (snapshot: ChatSnapshot) => T): T {
  const store = useStreamStore();
  return useSyncExternalStore(store.subscribe, () => selector(store.getSnapshot()));
}
