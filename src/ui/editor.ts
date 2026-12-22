import {
  autocompletion,
  snippetCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from '@codemirror/autocomplete';
import { HighlightStyle, StreamLanguage, syntaxHighlighting, type StreamParser } from '@codemirror/language';
import { linter, setDiagnostics, type Diagnostic } from '@codemirror/lint';
import { EditorState, Prec, type Extension } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { basicSetup } from 'codemirror';
import { KEYWORDS, compile } from 'malluscript';
import { REFERENCE } from './reference';

// ---------- syntax highlighting ----------

const ATOMS = new Set(['sheri', 'thettu', 'onnumilla', 'ariyilla']);
const KEYWORD_SET = new Set<string>(KEYWORDS.filter((w) => !ATOMS.has(w)));
const BUILTINS = new Set(REFERENCE.flatMap((s) => s.entries).filter((e) => e.kind === 'builtin').map((e) => e.word));

interface LexState {
  inComment: boolean;
  inTemplate: boolean;
  afterDot: boolean;
}

const malluParser: StreamParser<LexState> = {
  name: 'malluscript',
  startState: () => ({ inComment: false, inTemplate: false, afterDot: false }),
  token(stream, state) {
    if (state.inComment) {
      if (stream.skipTo('*/')) {
        stream.next();
        stream.next();
        state.inComment = false;
      } else stream.skipToEnd();
      return 'comment';
    }
    if (state.inTemplate) {
      while (!stream.eol()) {
        const ch = stream.next();
        if (ch === '\\') stream.next();
        else if (ch === '`') {
          state.inTemplate = false;
          break;
        }
      }
      return 'string';
    }
    if (stream.eatSpace()) return null;
    if (stream.match('//')) {
      stream.skipToEnd();
      return 'comment';
    }
    if (stream.match('/*')) {
      state.inComment = true;
      return 'comment';
    }
    const ch = stream.peek()!;
    if (ch === '"' || ch === "'") {
      stream.next();
      while (!stream.eol()) {
        const c = stream.next();
        if (c === '\\') stream.next();
        else if (c === ch) break;
      }
      return 'string';
    }
    if (ch === '`') {
      stream.next();
      state.inTemplate = true;
      return 'string';
    }
    if (stream.match(/^\d[\d_]*(\.\d+)?/) || stream.match(/^\.\d+/)) return 'number';
    if (stream.match(/^[A-Za-z_$][\w$]*/)) {
      const word = stream.current();
      const wasDot = state.afterDot;
      state.afterDot = false;
      if (wasDot) return 'propertyName';
      if (ATOMS.has(word)) return 'atom';
      if (KEYWORD_SET.has(word)) return 'keyword';
      if (BUILTINS.has(word)) return 'builtin';
      if (stream.match(/^\s*\(/, false)) return 'function';
      return 'variableName';
    }
    stream.next();
    state.afterDot = ch === '.';
    if ('{}[]()'.includes(ch)) return 'bracket';
    if (',;:'.includes(ch)) return 'punctuation';
    return 'operator';
  },
  tokenTable: {
    builtin: t.standard(t.variableName),
    function: t.function(t.variableName),
  },
  languageData: {
    commentTokens: { line: '//', block: { open: '/*', close: '*/' } },
    closeBrackets: { brackets: ['(', '[', '{', '"', "'", '`'] },
  },
};

export const malluLanguage = StreamLanguage.define(malluParser);

export const highlightStyle = HighlightStyle.define([
  { tag: t.keyword, color: 'var(--syn-keyword)', fontWeight: '600' },
  { tag: t.atom, color: 'var(--syn-atom)' },
  { tag: [t.standard(t.variableName), t.standard(t.name)], color: 'var(--syn-builtin)' },
  { tag: [t.function(t.variableName), t.function(t.name)], color: 'var(--syn-function)' },
  { tag: [t.string, t.special(t.string)], color: 'var(--syn-string)' },
  { tag: t.number, color: 'var(--syn-number)' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: 'var(--syn-comment)', fontStyle: 'italic' },
  { tag: [t.propertyName], color: 'var(--syn-property)' },
  { tag: [t.operator, t.punctuation, t.bracket], color: 'var(--syn-operator)' },
  { tag: [t.bool, t.null], color: 'var(--syn-atom)' },
  { tag: [t.definitionKeyword, t.controlKeyword, t.moduleKeyword], color: 'var(--syn-keyword)' },
  { tag: [t.variableName, t.name], color: 'var(--code-text)' },
]);

export const editorTheme = EditorView.theme(
  {
    '&': { height: '100%', backgroundColor: 'var(--editor-bg)', color: 'var(--code-text)', fontSize: '13px' },
    '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.6' },
    '.cm-content': { caretColor: 'var(--accent-text)', padding: '12px 0' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--accent-text)', borderLeftWidth: '2px' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
      backgroundColor: 'var(--selection) !important',
    },
    '.cm-gutters': { backgroundColor: 'var(--editor-bg)', color: 'var(--text-faint)', border: 'none' },
    '.cm-activeLine': { backgroundColor: 'var(--active-line)' },
    '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--accent-text)' },
    '.cm-matchingBracket': { backgroundColor: 'var(--selection)', outline: 'none' },
    '.cm-tooltip': { backgroundColor: 'var(--panel-2)', border: '1px solid var(--border)', color: 'var(--text)' },
    '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: 'var(--selection)', color: 'var(--text)' },
    '.cm-completionDetail': { color: 'var(--text-faint)', fontStyle: 'normal', marginLeft: '1em' },
    '.cm-completionInfo': { maxWidth: '320px', padding: '8px 10px' },
    '.cm-diagnostic-error': { borderLeftColor: 'var(--error)' },
    '.cm-lintRange-error': {
      backgroundImage: 'none',
      textDecoration: 'underline wavy var(--error)',
      textUnderlineOffset: '3px',
    },
    '.cm-panels': { backgroundColor: 'var(--panel)', color: 'var(--text)' },
    '.cm-searchMatch': { backgroundColor: 'rgba(247, 223, 30, 0.25)' },
  },
  { dark: true },
);

// ---------- autocomplete ----------

const entries = REFERENCE.flatMap((s) => s.entries);

function info(e: (typeof entries)[number]) {
  return () => {
    const el = document.createElement('div');
    el.className = 'completion-info';
    el.innerHTML = `<div><b>${e.word}</b> <span class="faint">${e.meaning}</span></div><div class="faint">JavaScript: <code>${e.js}</code></div><pre>${e.example.replace(/</g, '&lt;')}</pre>`;
    return el;
  };
}

const SNIPPETS: Completion[] = [
  snippetCompletion('aanenkil {\n\t${}\n}', { label: 'aanenkil', detail: 'if — condition kazhinju', type: 'keyword' }),
  snippetCompletion('allenkil {\n\t${}\n}', { label: 'allenkil', detail: 'else', type: 'keyword' }),
  snippetCompletion('ullidatholam {\n\t${}\n}', { label: 'ullidatholam', detail: 'while — condition kazhinju', type: 'keyword' }),
  snippetCompletion('oro ${i} ${1} muthal ${10} vare {\n\t${}\n}', { label: 'oro … muthal … vare', detail: 'for (range)', type: 'keyword' }),
  snippetCompletion('oro ${item} ${list} il {\n\t${}\n}', { label: 'oro … il', detail: 'for…of', type: 'keyword' }),
  snippetCompletion('pani ${peru}(${}) {\n\t\n}', { label: 'pani', detail: 'function', type: 'keyword' }),
  snippetCompletion('nokku {\n\t${}\n} pidi (e) {\n\t\n}', { label: 'nokku … pidi', detail: 'try / catch', type: 'keyword' }),
];

const snippetLabels = new Set(['aanenkil', 'allenkil', 'ullidatholam', 'pani']);

const WORD_COMPLETIONS: Completion[] = [
  ...SNIPPETS,
  ...entries
    .filter((e) => e.kind !== 'method' && !e.word.includes('…') && !snippetLabels.has(e.word))
    .map((e) => ({ label: e.word, detail: e.js, type: e.kind === 'keyword' ? 'keyword' : 'function', info: info(e) })),
  ...['muthal', 'vare', 'il', 'vekk', 'enkil'].map((w) => ({ label: w, type: 'keyword' })),
];

const METHOD_COMPLETIONS: Completion[] = entries
  .filter((e) => e.kind === 'method')
  .map((e) => ({ label: e.word, detail: e.js, type: e.word === 'neelam' ? 'property' : 'method', info: info(e) }));

function malluCompletions(ctx: CompletionContext): CompletionResult | null {
  const member = ctx.matchBefore(/\.\w*/);
  if (member) return { from: member.from + 1, options: METHOD_COMPLETIONS, validFor: /^\w*$/ };
  const word = ctx.matchBefore(/[A-Za-z_]\w*/);
  if (!word && !ctx.explicit) return null;
  return { from: word ? word.from : ctx.pos, options: WORD_COMPLETIONS, validFor: /^\w*$/ };
}

// ---------- errors in the editor ----------

export function diagnosticAt(state: EditorState, line: number, col: number, message: string): Diagnostic {
  const l = state.doc.line(Math.min(Math.max(1, line), state.doc.lines));
  const from = Math.min(l.from + Math.max(0, col - 1), l.to);
  const word = /^[\w$]+|^\S/.exec(state.doc.sliceString(from, l.to));
  const to = word ? from + word[0].length : Math.min(from + 1, state.doc.length);
  return { from, to: Math.max(to, from), severity: 'error', message };
}

const syntaxLinter = linter(
  (view) => {
    const { error } = compile(view.state.doc.toString());
    if (!error || error.kind !== 'syntax' || !error.pos) return [];
    return [diagnosticAt(view.state, error.pos.line, error.pos.col, error.message)];
  },
  { delay: 400 },
);

export function showRuntimeError(view: EditorView, line: number, col: number, message: string) {
  view.dispatch(setDiagnostics(view.state, [diagnosticAt(view.state, line, col, message)]));
}

// ---------- setup ----------

export function createEditor(
  parent: HTMLElement,
  doc: string,
  handlers: { onChange: (doc: string) => void; onRun: () => void },
): EditorView {
  const extensions: Extension[] = [
    basicSetup,
    malluLanguage,
    syntaxHighlighting(highlightStyle),
    editorTheme,
    autocompletion({ override: [malluCompletions], icons: false }),
    syntaxLinter,
    EditorState.tabSize.of(4),
    Prec.highest(
      keymap.of([
        {
          key: 'Mod-Enter',
          run: () => {
            handlers.onRun();
            return true;
          },
        },
      ]),
    ),
    EditorView.updateListener.of((u) => {
      if (u.docChanged) handlers.onChange(u.state.doc.toString());
    }),
  ];
  return new EditorView({ parent, state: EditorState.create({ doc, extensions }) });
}
