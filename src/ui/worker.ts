/// <reference lib="webworker" />
import { run } from 'malluscript';

export type ToWorker = { type: 'run'; source: string } | { type: 'input'; value: string };

export type FromWorker =
  | { type: 'output'; lines: string[] }
  | { type: 'input-request'; prompt: string }
  | { type: 'done'; error: { text: string; line?: number; col?: number } | null; ms: number };

const MAX_LINES = 5000;
const post = (m: FromWorker) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m);

let buffer: string[] = [];
let lastFlush = 0;
let printed = 0;
let pendingInput: ((v: string) => void) | null = null;

function flush() {
  if (buffer.length) post({ type: 'output', lines: buffer });
  buffer = [];
  lastFlush = performance.now();
}

function print(text: string) {
  if (printed >= MAX_LINES) return;
  printed++;
  buffer.push(printed === MAX_LINES ? `… ${MAX_LINES} line-il kooduthal print cheyyilla ishtaa.` : text);
  // Tight loops never yield to the event loop, so flush based on time rather than a timer.
  if (buffer.length >= 200 || performance.now() - lastFlush > 30) flush();
}

self.onmessage = async (e: MessageEvent<ToWorker>) => {
  const msg = e.data;
  if (msg.type === 'input') {
    pendingInput?.(msg.value);
    pendingInput = null;
    return;
  }
  const t0 = performance.now();
  lastFlush = t0;
  const error = await run(msg.source, {
    print,
    input: (prompt) => {
      flush();
      post({ type: 'input-request', prompt });
      return new Promise((resolve) => (pendingInput = resolve));
    },
  });
  flush();
  post({
    type: 'done',
    error: error ? { text: error.format(), line: error.pos?.line, col: error.pos?.col } : null,
    ms: Math.round(performance.now() - t0),
  });
};
