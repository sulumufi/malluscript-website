import { javascript } from '@codemirror/lang-javascript';
import { syntaxHighlighting } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import { EditorView, lineNumbers } from '@codemirror/view';
import type { CompileResult } from 'malluscript';
import { editorTheme, highlightStyle } from './editor';
import { ICONS } from './icons';

type Tab = 'js' | 'tokens';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export class CompilerView {
  private tab: Tab = 'js';
  private last: CompileResult | null = null;
  private jsView: EditorView;
  private tokensEl: HTMLElement;
  private errorEl: HTMLElement;

  constructor(root: HTMLElement) {
    root.innerHTML = `
      <div class="tabs" role="tablist">
        <button role="tab" data-tab="js" class="tab active">JavaScript</button>
        <button role="tab" data-tab="tokens" class="tab">Tokens</button>
        <span class="tabs-hint">Compiler view</span>
      </div>
      <div class="compiler-error" hidden></div>
      <div class="tab-body" data-body="js"></div>
      <div class="tab-body tokens" data-body="tokens" hidden></div>`;
    this.errorEl = root.querySelector('.compiler-error')!;
    this.tokensEl = root.querySelector('[data-body="tokens"]')!;
    this.jsView = new EditorView({
      parent: root.querySelector('[data-body="js"]')!,
      state: EditorState.create({
        doc: '',
        extensions: [
          lineNumbers(),
          javascript(),
          syntaxHighlighting(highlightStyle),
          editorTheme,
          EditorState.readOnly.of(true),
          EditorView.editable.of(false),
        ],
      }),
    });

    root.querySelectorAll<HTMLButtonElement>('.tab').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.tab = btn.dataset.tab as Tab;
        root.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b === btn));
        root.querySelectorAll<HTMLElement>('.tab-body').forEach((b) => (b.hidden = b.dataset.body !== this.tab));
        this.render();
      }),
    );
  }

  update(result: CompileResult) {
    this.last = result;
    this.render();
  }

  private render() {
    const r = this.last;
    if (!r) return;
    this.errorEl.hidden = !r.error;
    if (r.error) {
      this.errorEl.innerHTML = ICONS.alert;
      this.errorEl.append(`${r.error.format()} (last working version kaanikkunnu)`);
    }

    // Keep showing the last good output while the user is mid-edit.
    if (this.tab === 'js' && r.js !== null) {
      this.jsView.dispatch({ changes: { from: 0, to: this.jsView.state.doc.length, insert: r.js } });
    }
    if (this.tab === 'tokens' && r.tokens) this.renderTokens(r.tokens);
  }

  private renderTokens(tokens: NonNullable<CompileResult['tokens']>) {
    const byLine = new Map<number, typeof tokens>();
    for (const tok of tokens) {
      if (tok.type === 'eof') continue;
      const list = byLine.get(tok.pos.line) ?? [];
      list.push(tok);
      byLine.set(tok.pos.line, list);
    }
    let html = '';
    for (const [line, toks] of byLine) {
      html += `<div class="tok-line"><span class="tok-ln">${line}</span><div class="tok-list">`;
      for (const tok of toks) {
        const text = tok.type === 'string' ? JSON.stringify(tok.value) : tok.type === 'template' ? '`…`' : tok.value;
        html += `<span class="tok tok-${tok.type}" title="${tok.type} · line ${tok.pos.line}, col ${tok.pos.col}"><small>${tok.type}</small>${esc(text)}</span>`;
      }
      html += '</div></div>';
    }
    this.tokensEl.innerHTML = html || '<p class="faint">Onnum illa — code ezhuthu!</p>';
  }
}
