import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { CANNED_ANSWER, CONVERSATIONS, tokenise } from './data';

const PORT = Number(process.env.MOCK_PORT ?? 8787);
export const TOKEN_INTERVAL_MS = 25;
const FAIL_AFTER_TOKENS = 12;

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function drainBody(req: IncomingMessage): Promise<void> {
  return new Promise((resolve) => {
    req.on('data', () => undefined);
    req.on('end', () => resolve());
  });
}

async function handleChat(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
  await drainBody(req);
  const shouldFail = url.searchParams.get('fail') === '1';
  const tokens = tokenise(CANNED_ANSWER);
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });

  let index = 0;
  const timer = setInterval(() => {
    if (shouldFail && index === FAIL_AFTER_TOKENS) {
      res.write(`event: error\ndata: ${JSON.stringify({ message: 'Simulated upstream failure' })}\n\n`);
      stop('simulated failure');
      res.end();
      return;
    }
    const token = tokens[index];
    if (token === undefined) {
      res.write('data: [DONE]\n\n');
      stop('completed');
      res.end();
      return;
    }
    res.write(`data: ${JSON.stringify({ token })}\n\n`);
    index += 1;
  }, TOKEN_INTERVAL_MS);

  let stopped = false;
  function stop(reason: string): void {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    console.log(`[chat] ${reason} after ${index}/${tokens.length} tokens`);
  }

  // 'close' on the response fires for both normal completion and client disconnect,
  // so this one listener is what guarantees we never write into a dead socket.
  res.on('close', () => stop('client disconnected'));
}

async function handleConversations(res: ServerResponse, url: URL): Promise<void> {
  const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
  // Slow mode makes shorter (earlier) queries slower than longer (later) ones,
  // which reliably produces out-of-order responses for the client to guard against.
  const delay = url.searchParams.get('slow') === '1' ? Math.max(100, 1600 - q.length * 300) : 0;
  await new Promise((resolve) => setTimeout(resolve, delay));
  const results = CONVERSATIONS.filter(
    (c) => q === '' || c.title.toLowerCase().includes(q) || c.snippet.toLowerCase().includes(q),
  );
  sendJson(res, 200, { query: q, delayMs: delay, results });
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  if (req.method === 'POST' && url.pathname === '/api/chat') {
    void handleChat(req, res, url);
  } else if (req.method === 'GET' && url.pathname === '/api/conversations') {
    void handleConversations(res, url);
  } else {
    sendJson(res, 404, { error: 'Not found' });
  }
});

server.listen(PORT, () => {
  console.log(`[mock] listening on http://localhost:${PORT}`);
});
