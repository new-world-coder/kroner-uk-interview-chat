import { MALICIOUS_SAMPLE_ID } from '../lib/samples';

export type TourActionId = 'seed' | 'sendPrompt' | 'failAndSend' | 'slowSearch' | 'malicious';

export interface TourStop {
  title: string;
  explanation: string;
  why: string;
  selector: string;
  action?: { id: TourActionId; label: string };
  /** Stops whose target lives in the developer overlay open it automatically. */
  needsDevOverlay?: boolean;
}

export const TOUR_STOPS: readonly TourStop[] = [
  {
    title: 'Message list and virtualisation',
    explanation:
      'Every message is a memoised component keyed by id, and past forty messages only the rows inside the scroll window plus a small overscan are mounted.',
    why: 'A long conversation costs about the same to render as a short one, so streaming stays smooth at message four hundred.',
    selector: '[data-tour="transcript"]',
    action: { id: 'seed', label: 'Add 60 messages' },
  },
  {
    title: 'Render counter overlay',
    explanation:
      'Each message shows its own commit count; while a reply streams only the streaming message climbs and every finished message stays put.',
    why: 'It proves the memo comparator works: new tokens never re-render conversation history.',
    selector: '[data-tour="render-counts"]',
    action: { id: 'sendPrompt', label: 'Stream a reply' },
    needsDevOverlay: true,
  },
  {
    title: 'Token buffer and flush interval',
    explanation:
      'Tokens land in a buffer outside React and a requestAnimationFrame loop publishes them at most every 60 ms, so tokens received outpaces renders committed.',
    why: 'React commits a handful of times per second instead of once per token, which keeps typing and scrolling responsive.',
    selector: '[data-tour="buffer-stats"]',
    action: { id: 'sendPrompt', label: 'Stream a reply' },
    needsDevOverlay: true,
  },
  {
    title: 'Cancel and abort',
    explanation:
      'Cancel aborts the fetch through an AbortController, the server notices the disconnect and stops emitting, and the partial reply stays in place marked stopped.',
    why: 'People can bail out of a bad answer without losing what was already useful, and the backend stops spending tokens.',
    selector: '[data-tour="composer"]',
    action: { id: 'sendPrompt', label: 'Stream a reply, then press Cancel' },
  },
  {
    title: 'Error and retry',
    explanation:
      'Loading the page with ?fail=1, or pressing the action, makes the next reply fail mid-stream and offers a single Retry that re-sends the last user message.',
    why: 'Failures are recoverable in one keystroke without the user retyping anything.',
    selector: '[data-tour="status-bar"]',
    action: { id: 'failAndSend', label: 'Send a reply that fails' },
  },
  {
    title: 'Debounced search',
    explanation:
      'The search box waits 300 ms after the last keystroke, and each request carries a sequence number so a slow earlier response never overwrites a faster later one.',
    why: 'With slow mode on, shorter queries return last; the counter shows them discarded instead of flashing wrong results.',
    selector: '[data-tour="search"]',
    action: { id: 'slowSearch', label: 'Turn on slow responses' },
  },
  {
    title: 'Safe markdown rendering',
    explanation:
      'Assistant output goes through react-markdown and rehype-sanitize, so the script tag, onerror handler and javascript: links in the malicious sample are stripped.',
    why: 'Model output is untrusted input, and a prompt-injected reply must never execute code in the user’s session.',
    selector: `[data-message-id="${MALICIOUS_SAMPLE_ID}"]`,
    action: { id: 'malicious', label: 'Insert malicious sample' },
  },
  {
    title: 'Accessibility',
    explanation:
      'This aria-live="polite" region announces each completed turn once rather than every token, and every control is reachable by keyboard with focus returning to the composer.',
    why: 'Screen reader users hear the finished answer instead of a stream of word fragments.',
    selector: '[data-tour="live-region"]',
  },
];
