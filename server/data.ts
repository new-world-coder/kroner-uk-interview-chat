export const CANNED_ANSWER = `Streaming a model response into React is mostly a **scheduling** problem, not a networking one.

Tokens arrive far faster than a person can read them. If every token calls \`setState\`, React reconciles the whole transcript dozens of times a second, and long conversations start to stutter.

The fix has three parts:

1. Keep the growing message in a store that lives *outside* React.
2. Buffer incoming tokens and publish them on an animation frame, no more often than a fixed interval.
3. Memoise every finished message so only the one that is still streaming re-renders.

Finally, treat the text as untrusted input. A model can be talked into emitting \`<script>\` tags or \`javascript:\` links, so the markdown renderer sanitises before anything reaches the DOM.

That is the whole trick: *move the hot path out of React, and let React render in batches.*`;

export interface Conversation {
  id: string;
  title: string;
  snippet: string;
  updatedAt: string;
}

const RAW: ReadonlyArray<[string, string]> = [
  ['Streaming tokens into React', 'Why useState per token stutters on long transcripts.'],
  ['Debounce versus throttle', 'Picking the right primitive for a search box.'],
  ['Virtualising a chat log', 'Windowing by index and scroll offset without a library.'],
  ['Abort controllers in fetch', 'Cancelling a stream and keeping the partial reply.'],
  ['Sanitising model output', 'rehype-sanitize, script tags and javascript: links.'],
  ['aria-live and screen readers', 'Announcing a turn once instead of per token.'],
  ['Retry semantics', 'Re-sending the last user message after a failure.'],
  ['Out-of-order responses', 'Request sequence numbers beat stale search results.'],
  ['Server-sent events primer', 'text/event-stream framing and the DONE sentinel.'],
  ['Scroll pinning heuristics', 'A 40 pixel threshold and a jump-to-latest pill.'],
  ['Keyboard-only chat', 'Enter sends, Shift+Enter adds a newline, focus returns.'],
  ['Measuring renders', 'Counting commits honestly under React StrictMode.'],
];

export const CONVERSATIONS: Conversation[] = RAW.map(([title, snippet], i) => ({
  id: `c${i + 1}`,
  title,
  snippet,
  updatedAt: new Date(Date.UTC(2026, 10, 30 - i)).toISOString(),
}));

/** Splits text into word-ish tokens, keeping whitespace attached so the client can concatenate. */
export function tokenise(text: string): string[] {
  return text.match(/\s*\S+|\s+$/g) ?? [];
}
