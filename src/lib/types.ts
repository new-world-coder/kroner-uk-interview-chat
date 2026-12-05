export type Role = 'user' | 'assistant';

export type MessageStatus = 'done' | 'streaming' | 'stopped' | 'error';

export interface Message {
  readonly id: string;
  readonly role: Role;
  readonly content: string;
  readonly status: MessageStatus;
}

export type ChatStatus = 'idle' | 'streaming' | 'error';

export interface CompletedTurn {
  readonly seq: number;
  readonly outcome: 'done' | 'stopped' | 'error';
  readonly text: string;
}

export interface ChatSnapshot {
  readonly messages: readonly Message[];
  readonly status: ChatStatus;
  readonly error: string | null;
  readonly lastTurn: CompletedTurn | null;
}

export interface StreamStats {
  tokensReceived: number;
  tokensBuffered: number;
  flushes: number;
}

export interface Conversation {
  id: string;
  title: string;
  snippet: string;
  updatedAt: string;
}
