# Agent Chat

A single-page demo of streaming LLM-style replies into React without wrecking the render path.
Tokens never touch `useState`: they land in an external store, are buffered, and are published
to React in batches on an animation frame. A built-in **Demo Tour** walks through every technique.

Stack: Vite, React 18, TypeScript (strict, no `any`), Vitest + React Testing Library, plain CSS
modules. Runtime dependencies are React, `react-markdown`, `rehype-raw` and `rehype-sanitize`.
No state, virtualisation, animation or UI library. Nothing calls a real model.

## Running it

Requires Node 18+ (developed on Node 22).

```bash
npm install
npm run server   # terminal 1: mock SSE server on http://localhost:8787 (override with MOCK_PORT)
npm run dev      # terminal 2: Vite on http://localhost:5173, proxies /api to the mock server
```

```bash
npm test           # vitest + React Testing Library (jsdom)
npm run typecheck  # tsc --noEmit for the app/tests and for the server/vite config
npm run build      # typecheck, then production bundle
```

### Mock server (`server/`)

- `POST /api/chat` responds with `text/event-stream`, one token every 25 ms from a canned
  multi-paragraph answer as `data: {"token":"..."}`, then `data: [DONE]`. A `close` listener on
  the response clears the timer, so a client disconnect (Cancel) stops emission; the server logs
  `client disconnected after N/142 tokens`.
- `POST /api/chat?fail=1` emits 12 tokens and then an `event: error`.
- `GET /api/conversations?q=` returns twelve fake conversations filtered on title and snippet.
  With `&slow=1` shorter queries are delayed longer (1600 ms minus 300 ms per character), which
  reliably produces out-of-order responses.

### Hidden switches and shortcuts

| Switch | Effect |
| --- | --- |
| `?fail=1` | The next reply fails mid-stream; Retry re-sends the last user message |
| `?debug=1` | Unlocks the malicious sample message (tour stop 7, dev overlay) |
| `?slowSearch=1` | Starts with out-of-order search responses enabled |
| `#tour/N` | Deep-links to tour stop N (1 to 8) |
| `t` / `d` | Toggle the Demo Tour / developer overlay (ignored while typing) |
| `←` `→` `Esc` | Previous / next tour stop, close the tour |

## Where things live

- `src/lib/streamStore.ts`: the external store (`subscribe`, `getSnapshot`, `appendToken`,
  `finalise`, `cancel`, `reset`, plus `beginTurn`, `fail`, `clearError`) and the rAF flush loop.
  `FLUSH_INTERVAL_MS = 60` is exported. The scheduler is injectable so tests can crank frames.
- `src/lib/storeContext.tsx`: `useStoreSelector`, a `useSyncExternalStore` wrapper for slices.
- `src/lib/renderCounter.ts`: commit counter used by the dev overlay, the badges and the tests.
- `src/hooks/`: `useChat` (fetch, AbortController, retry), `usePinnedScroll` (40 px threshold),
  `useWindowing`, `useConversationSearch` (300 ms debounce, sequence guard), `useHotkeys`.
- `src/components/`: `Transcript`, `MessageItem` (memoised), `Markdown` (the sanitised render
  site), `Composer`, `StatusBar` (error/Retry, streaming indicator, aria-live region),
  `ConversationSearch`, `EmptyState`, `DevOverlay`.
- `src/tour/`: stop data, hash-synced state, panel, and the outline/tooltip highlighter.
- `tests/`: render batching, cancel, debounce and out-of-order search, sanitiser, tour.

### How the numbers in the dev overlay are measured

`useRenderCount` records **commits**, not render calls, from an effect. StrictMode double-invokes
render bodies and replays mount effects, so each render mints a token and the effect only counts
a token once. The overlay polls every 200 ms instead of subscribing, so watching the numbers does
not add renders to the path being measured. "Renders committed" counts commits of the streaming
message; with 25 ms tokens and a 60 ms floor it settles around 2.5 tokens per commit, and every
finished message stays at one render however long the reply runs.

## Decision log

1. **Streaming text lives in an external store read through `useSyncExternalStore`.**
   Rejected: `useState`/`useReducer` per token. Each token would schedule a render of whatever
   owns the state, usually the whole chat, and the cost would scale with tokens rather than frames.
   An external store also gives tests a plain object to drive and assert against.
2. **A `requestAnimationFrame` loop publishes at most every 60 ms.**
   Rejected: `setInterval` or a throttled `setTimeout`. Timers fire off the paint cycle and keep
   running with nothing to flush; rAF is aligned with paint, parks itself when the buffer is
   empty, and pauses in background tabs. The 60 ms floor is a named constant so it can be tuned.
3. **Messages are immutable and `React.memo` compares `message` by reference.**
   Rejected: a deep or content-based comparator. The store replaces only the streaming message
   object on each flush, so reference equality is exact and O(1); comparing contents would cost
   O(text) for every message on every flush. The comparator deliberately ignores the stable
   `measureRef` callback.
4. **Components subscribe to the slice they need (`status`, `error`, `lastTurn`, `messages`).**
   Rejected: one subscription at the top passing props down. That re-renders the composer, status
   bar and sidebar on every flush; with slice selectors the composer commits only when streaming
   starts or stops.
5. **Hand-rolled windowing by index and scroll offset, with heights measured by one
   `ResizeObserver`.** Rejected: fixed row heights, which are wrong for markdown, and a
   virtualisation library, which the brief rules out. It activates only above 40 messages so
   short chats keep native behaviour (find-in-page, full accessibility tree).
6. **Search responses carry a request sequence number; older ones are dropped and counted.**
   Rejected: relying on `AbortController` alone. Aborting hides the race rather than handling it,
   does not cover sources that cannot be aborted (caches, workers), and the stale-discard counter
   makes the guard visible in the tour.
7. **`react-markdown` with `rehype-raw` followed by `rehype-sanitize` (GitHub schema).**
   Rejected: rendering model HTML through `dangerouslySetInnerHTML` plus DOMPurify, and stripping
   all HTML with `skipHtml`. The first puts an HTML string in the DOM path; the second loses
   benign tags such as `<kbd>` and leaves the sanitiser untested. Sanitise must be the last plugin.
8. **A separate, visible `aria-live="polite"` status region announces each completed turn once.**
   Rejected: `aria-live` or `role="log"` on the transcript. `role="log"` implies a polite live
   region, so a screen reader would announce every flush as word fragments. The error banner is
   `role="alert"` and is not repeated in the live region.

## Known limitations of the windowing

- Rows that have never been mounted use a 96 px estimate, so the scrollbar thumb can resize and
  jump while scrolling up quickly through history that has not been measured yet.
- There is no scroll anchoring: if a row above the viewport changes height (fonts loading, a
  window resize), visible content shifts.
- Cached heights are keyed by message id and never invalidated. After a width change, rows that
  are not mounted keep their old height until they are scrolled back into view.
- Offsets are a prefix sum rebuilt on every render and the window start is a linear scan: fine
  for thousands of messages, not for hundreds of thousands.
- Rows outside the window are not in the DOM, so browser find-in-page, text selection across the
  window and screen-reader browse mode only see the rendered slice.
- While windowed, each auto-scroll causes a second commit of `Transcript` (scroll, then new
  window). Message components are memoised, so this costs a list diff, not message renders.

## What I would do differently with more time

- **Incremental markdown.** The streaming message re-parses its whole text on every flush, which
  is O(n²) over a long reply. Splitting finished blocks into memoised children would make each
  flush parse only the trailing paragraph.
- **Adaptive flush interval.** Derive the interval from measured commit duration (React Profiler
  or `PerformanceObserver` long tasks) instead of a fixed 60 ms.
- **Browser tests in CI.** The tour and keyboard flow were smoke-tested with a headless Chrome
  script during development; I would check that in as a Playwright suite with screenshot diffs.
- **Sturdier windowing.** Anchor-based scroll restoration, height invalidation on width change,
  binary search over offsets, and an accessible "load earlier messages" affordance.
- **Tour polish.** Measure the tooltip instead of estimating its height, add collision handling
  against the tour panel, and mark the rest of the page `inert` while a stop needs attention.
- **Server realism.** Respect back-pressure (`res.write` return value), vary token timing, and
  stream an answer derived from the prompt so retries and cancels are easier to tell apart.
