import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import { EXAMPLES as examples, compile } from 'malluscript';
import { CompilerView } from './compilerView';
import { createEditor, showRuntimeError } from './editor';
import { REFERENCE } from './reference';
import type { FromWorker, ToWorker } from './worker';
import MalluWorker from './worker?worker';
import './style.css';
import { ICONS } from './icons';
import { initSplitters } from './splitters';
import { initAnalytics } from './analytics';
import { initThemeToggle } from './themeToggle';

// ---------- elements ----------

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const consoleEl = $<HTMLDivElement>('console');
const statusEl = $<HTMLSpanElement>('status');
const runBtn = $<HTMLButtonElement>('run-btn');
const stopBtn = $<HTMLButtonElement>('stop-btn');
const examplesEl = $<HTMLSelectElement>('examples');

// ---------- initial code: share link > last session > hello example ----------

const STORAGE_KEY = 'malluscript:code';

function initialCode(): string {
  const match = location.hash.match(/^#code=(.+)$/);
  if (match) {
    const code = decompressFromEncodedURIComponent(match[1]);
    if (code) return code;
  }
  return localStorage.getItem(STORAGE_KEY) ?? examples[0]?.code ?? 'parayu("Namaskaram!")\n';
}

// ---------- compiler view (live) ----------

const compilerView = new CompilerView($('compiler'));
let compileTimer: number | undefined;
function scheduleCompile(code: string) {
  clearTimeout(compileTimer);
  compileTimer = window.setTimeout(() => compilerView.update(compile(code)), 250);
}

// ---------- editor ----------

const editor = createEditor($('editor'), initialCode(), {
  onChange: (code) => {
    localStorage.setItem(STORAGE_KEY, code);
    scheduleCompile(code);
  },
  onRun: () => runCode(),
});
compilerView.update(compile(editor.state.doc.toString()));

// ---------- console ----------

function addLine(text: string, kind: 'out' | 'error' | 'info' | 'input' = 'out', line?: number) {
  const el = document.createElement('div');
  el.className = `line ${kind}`;
  el.textContent = text;
  if (line) {
    el.classList.add('clickable');
    el.title = 'Click cheythal aa line-ilekku pokum';
    el.addEventListener('click', () => {
      const l = editor.state.doc.line(Math.min(line, editor.state.doc.lines));
      editor.dispatch({ selection: { anchor: l.from }, scrollIntoView: true });
      editor.focus();
    });
  }
  consoleEl.append(el);
  consoleEl.scrollTop = consoleEl.scrollHeight;
}

function clearConsole() {
  consoleEl.innerHTML = '';
}

function askInput(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    const row = document.createElement('form');
    row.className = 'input-row';
    row.innerHTML = `<label><span class="prompt"></span><input type="text" autocomplete="off" spellcheck="false" /></label><button class="btn primary small" type="submit">Kodukku${ICONS.enter}</button>`;
    row.querySelector('.prompt')!.textContent = prompt ? `${prompt} ` : '› ';
    const input = row.querySelector('input')!;
    row.addEventListener('submit', (e) => {
      e.preventDefault();
      row.remove();
      addLine(`${prompt ? prompt + ' ' : '› '}${input.value}`, 'input');
      resolve(input.value);
    });
    consoleEl.append(row);
    consoleEl.scrollTop = consoleEl.scrollHeight;
    input.focus();
  });
}

// ---------- running ----------

let worker: Worker | null = null;

function setRunning(running: boolean) {
  runBtn.hidden = running;
  stopBtn.hidden = !running;
  statusEl.className = `status ${running ? 'running' : ''}`;
  if (running) statusEl.textContent = 'Odikkondirikkunnu…';
}

const isNarrow = window.matchMedia('(max-width: 900px)');

function runCode() {
  worker?.terminate();
  clearConsole();
  setRunning(true);
  // On phones the output sits below the editor, so bring it into view.
  if (isNarrow.matches) consoleEl.closest('.pane')!.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const w = new MalluWorker();
  worker = w;
  w.onmessage = async (e: MessageEvent<FromWorker>) => {
    if (worker !== w) return;
    const msg = e.data;
    if (msg.type === 'output') {
      for (const line of msg.lines) addLine(line);
    } else if (msg.type === 'input-request') {
      statusEl.textContent = 'Ningalude marupadikku kaathirikkunnu…';
      const value = await askInput(msg.prompt);
      if (worker === w) {
        statusEl.textContent = 'Odikkondirikkunnu…';
        w.postMessage({ type: 'input', value } satisfies ToWorker);
      }
    } else if (msg.type === 'done') {
      setRunning(false);
      w.terminate();
      worker = null;
      if (msg.error) {
        addLine(msg.error.text, 'error', msg.error.line);
        statusEl.textContent = 'Pishaku patti';
        statusEl.className = 'status error';
        if (msg.error.line) showRuntimeError(editor, msg.error.line, msg.error.col ?? 1, msg.error.text);
      } else {
        if (!consoleEl.children.length) addLine('(Onnum parayan illa — parayu() use cheyyu)', 'info');
        statusEl.textContent = `Kidu! · ${msg.ms} ms`;
        statusEl.className = 'status ok';
      }
    }
  };
  w.onerror = (err) => {
    err.preventDefault();
    // No message means the worker script itself didn't load (network, redirect, old cached page).
    addLine(
      err.message
        ? `Worker pishaku: ${err.message}`
        : 'Code odikkan pattiyilla: the runner could not load. Reload the page and try again.',
      'error',
    );
    setRunning(false);
  };
  w.postMessage({ type: 'run', source: editor.state.doc.toString() } satisfies ToWorker);
}

function stopCode() {
  if (!worker) return;
  worker.terminate();
  worker = null;
  consoleEl.querySelector('.input-row')?.remove();
  addLine('Nirthi.', 'info');
  setRunning(false);
  statusEl.textContent = 'Nirthi';
}

runBtn.addEventListener('click', runCode);
stopBtn.addEventListener('click', stopCode);
$('clear-btn').addEventListener('click', () => {
  clearConsole();
  statusEl.textContent = '';
  statusEl.className = 'status';
});

// ---------- examples dropdown ----------

examplesEl.innerHTML =
  '<option value="" disabled selected>Udaharanangal (exambles)</option>' +
  examples.map((ex) => `<option value="${ex.id}">${ex.title}</option>`).join('');
examplesEl.addEventListener('change', () => {
  const ex = examples.find((x) => x.id === examplesEl.value);
  examplesEl.value = '';
  if (!ex) return;
  editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: ex.code } });
  clearTimeout(compileTimer);
  compilerView.update(compile(ex.code));
  history.replaceState(null, '', location.pathname);
  runCode();
});

// ---------- share ----------

function toast(text: string) {
  const el = $('toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout((el as any)._t);
  (el as any)._t = setTimeout(() => (el.hidden = true), 2200);
}

$('share-btn').addEventListener('click', async () => {
  const url = `${location.origin}${location.pathname}#code=${compressToEncodedURIComponent(editor.state.doc.toString())}`;
  history.replaceState(null, '', url);
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copy aayi! Koottukaarkku ayachu kodukku.');
  } catch {
    toast('Link address bar-il undu — copy cheythu share cheyyu.');
  }
});

// ---------- cheat sheet ----------

const dialog = $<HTMLDialogElement>('cheatsheet');
$('cheatsheet-body').innerHTML = REFERENCE.map(
  (section) => `
  <section>
    <h3>${section.title}</h3>
    <table>
      <thead><tr><th>MalluScript</th><th>JavaScript</th><th>Artham</th><th>Udaharanam</th></tr></thead>
      <tbody>
        ${section.entries
          .map(
            (e) =>
              `<tr><td><code class="kw">${e.word}</code></td><td><code>${e.js}</code></td><td>${e.meaning}</td><td><code>${e.example.replace(/</g, '&lt;')}</code></td></tr>`,
          )
          .join('')}
      </tbody>
    </table>
  </section>`,
).join('');
$('cheatsheet-btn').addEventListener('click', () => dialog.showModal());
dialog.querySelector('[data-close]')!.addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) dialog.close();
});

initThemeToggle(document.getElementById('theme-btn') as HTMLButtonElement);
initSplitters();

initAnalytics();
