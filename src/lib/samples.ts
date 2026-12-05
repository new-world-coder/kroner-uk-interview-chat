import { createId } from './streamStore';
import type { Message } from './types';

export const SUGGESTED_PROMPTS = [
  'How do I stream tokens into React without re-rendering everything?',
  'Explain why model output must be sanitised before rendering.',
  'What does a 60 ms flush interval buy me?',
] as const;

export const MALICIOUS_SAMPLE_ID = 'malicious-sample';

export const MALICIOUS_SAMPLE: Message = {
  id: MALICIOUS_SAMPLE_ID,
  role: 'assistant',
  status: 'done',
  content: [
    '**Debug sample: a prompt-injected reply.** Everything below is hostile; none of it should run.',
    '',
    '<script>window.__pwned = true; alert("xss")</script>',
    '',
    '<img src="x" onerror="window.__pwned = true" alt="broken image with onerror">',
    '',
    '[A javascript: link](javascript:alert(1)) and <a href="javascript:alert(2)" onclick="alert(3)">a raw anchor</a>',
    '',
    '<iframe src="https://example.com"></iframe><kbd>Safe kbd survives</kbd>',
  ].join('\n'),
};

const FILLER = [
  'Short reply.',
  'A medium-length answer that wraps onto a second line in most layouts, which is what makes windowing with measured heights worth the trouble.',
  'A longer answer with a list:\n\n- first point\n- second point\n- third point',
];

/** Builds alternating user/assistant history to push the transcript past the windowing threshold. */
export function seedMessages(count: number): Message[] {
  return Array.from({ length: count }, (_, i): Message => {
    const role = i % 2 === 0 ? 'user' : 'assistant';
    const body = FILLER[i % FILLER.length] ?? '';
    return { id: createId('seed'), role, status: 'done', content: `#${i + 1} ${role === 'user' ? 'Question' : body}` };
  });
}
