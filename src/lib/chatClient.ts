import type { Message } from './types';

export interface StreamChatOptions {
  messages: readonly Pick<Message, 'role' | 'content'>[];
  signal: AbortSignal;
  onToken: (token: string) => void;
  simulateFailure?: boolean;
}

export class StreamError extends Error {}

interface SseEvent {
  event: string;
  data: string;
}

function parseEvent(block: string): SseEvent {
  let event = 'message';
  const data: string[] = [];
  for (const line of block.split('\n')) {
    if (line.startsWith('event:')) event = line.slice(6).trim();
    else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
  }
  return { event, data: data.join('\n') };
}

function readToken(data: string): string {
  const parsed: unknown = JSON.parse(data);
  if (typeof parsed === 'object' && parsed !== null && 'token' in parsed && typeof parsed.token === 'string') {
    return parsed.token;
  }
  throw new StreamError('Malformed token event');
}

function readErrorMessage(data: string): string {
  try {
    const parsed: unknown = JSON.parse(data);
    if (typeof parsed === 'object' && parsed !== null && 'message' in parsed && typeof parsed.message === 'string') {
      return parsed.message;
    }
  } catch {
    /* fall through to the generic message */
  }
  return 'The stream failed';
}

/** POSTs to the mock server and feeds each SSE token to `onToken` until [DONE]. */
export async function streamChat({ messages, signal, onToken, simulateFailure }: StreamChatOptions): Promise<void> {
  const url = simulateFailure ? '/api/chat?fail=1' : '/api/chat';
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify({ messages }),
    signal,
  });
  if (!res.ok || !res.body) throw new StreamError(`Request failed with status ${res.status}`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) throw new StreamError('Stream ended before [DONE]');
    buffer += decoder.decode(value, { stream: true });
    let boundary = buffer.indexOf('\n\n');
    while (boundary !== -1) {
      const { event, data } = parseEvent(buffer.slice(0, boundary));
      buffer = buffer.slice(boundary + 2);
      if (event === 'error') throw new StreamError(readErrorMessage(data));
      if (data === '[DONE]') {
        await reader.cancel();
        return;
      }
      if (data !== '') onToken(readToken(data));
      boundary = buffer.indexOf('\n\n');
    }
  }
}
