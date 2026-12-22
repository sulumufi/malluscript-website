import { javascriptLanguage } from '@codemirror/lang-javascript';
import type { Language } from '@codemirror/language';
import { highlightTree, tagHighlighter, tags as t } from '@lezer/highlight';
import { compressToEncodedURIComponent } from 'lz-string';
import { LIST_METHODS, STRING_METHODS, run } from 'malluscript';
import { malluLanguage } from './editor';
import { REFERENCE, type RefEntry } from './reference';
import './docs.css';
import { ICONS } from './icons';
import { initThemeToggle } from './themeToggle';
import { initAnalytics } from './analytics';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---------- syntax highlighting for static code blocks ----------

const highlighter = tagHighlighter([
  { tag: t.keyword, class: 'hl-k' },
  { tag: [t.atom, t.bool, t.null], class: 'hl-a' },
  { tag: t.standard(t.variableName), class: 'hl-b' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], class: 'hl-f' },
  { tag: [t.string, t.special(t.string)], class: 'hl-s' },
  { tag: t.number, class: 'hl-n' },
  { tag: t.comment, class: 'hl-c' },
  { tag: t.propertyName, class: 'hl-p' },
  { tag: [t.operator, t.punctuation, t.bracket], class: 'hl-o' },
]);

function highlight(code: string, language: Language): string {
  const tree = language.parser.parse(code);
  let html = '';
  let pos = 0;
  highlightTree(tree, highlighter, (from, to, classes) => {
    if (from > pos) html += esc(code.slice(pos, from));
    html += `<span class="${classes}">${esc(code.slice(from, to))}</span>`;
    pos = to;
  });
  return html + esc(code.slice(pos));
}

// ---------- runnable examples ----------

function enhanceExample(pre: HTMLPreElement) {
  const code = pre.textContent!.replace(/\n$/, '');
  pre.innerHTML = highlight(code, malluLanguage);
  if (pre.dataset.run === 'no') return;

  const wrap = document.createElement('div');
  wrap.className = 'example';
  pre.replaceWith(wrap);

  const bar = document.createElement('div');
  bar.className = 'example-bar';
  bar.innerHTML = `
    <span class="example-label">${pre.dataset.expect === 'error' ? 'Pishaku udaharanam (error example)' : 'MalluScript'}</span>
    <span class="example-actions">
      <a class="btn ghost small" href="./#code=${compressToEncodedURIComponent(code + '\n')}" title="Ee code playground-il thurakku">Playground${ICONS.external}</a>
      <button class="btn primary small" type="button">${ICONS.play}Odikku</button>
    </span>`;

  const output = document.createElement('div');
  output.className = 'example-output';
  output.hidden = true;

  wrap.append(bar, pre, output);

  const button = bar.querySelector('button')!;
  button.addEventListener('click', async () => {
    button.disabled = true;
    output.hidden = false;
    output.innerHTML = '';
    const add = (text: string, cls = '') => {
      const line = document.createElement('div');
      line.className = `out-line ${cls}`;
      line.textContent = text;
      output.append(line);
    };
    const error = await run(
      code,
      {
        print: (text) => add(text),
        input: async (question) => window.prompt(question || 'MalluScript chodikkunnu:') ?? '',
      },
      { timeLimitMs: 3000 },
    );
    if (error) add(error.format(), 'error');
    else if (!output.children.length) add('(onnum print cheythilla)', 'muted');
    button.disabled = false;
    button.innerHTML = `${ICONS.again}Veendum`;
  });
}

document.querySelectorAll<HTMLPreElement>('pre.mallu').forEach(enhanceExample);
document.querySelectorAll<HTMLPreElement>('pre.js').forEach((pre) => {
  pre.innerHTML = highlight(pre.textContent!.replace(/\n$/, ''), javascriptLanguage);
});

// ---------- reference tables generated from the same data as the playground cheat sheet ----------

const STRING_EXAMPLES: Record<string, string> = {
  neelam: '"Kerala".neelam',
  undo: '"Kerala".undo("ral")',
  evide: '"Kerala".evide("r")',
  kashanam: '"Kerala".kashanam(0, 3)',
};

const methodEntries = REFERENCE.flatMap((s) => s.entries).filter((e) => e.kind === 'method');

function refTable(entries: RefEntry[], exampleFor: (e: RefEntry) => string = (e) => e.example): string {
  const rows = entries
    .map(
      (e) => `<tr>
        <td><code class="kw">${esc(e.word)}</code></td>
        <td><code>${esc(e.js)}</code></td>
        <td>${esc(e.meaning)}</td>
        <td class="code-cell">${highlight(exampleFor(e), malluLanguage)}</td>
      </tr>`,
    )
    .join('');
  return `<table class="ref"><thead><tr><th>MalluScript</th><th>JavaScript</th><th>Meaning</th><th>Example</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function fullMapping(): string {
  const rows = REFERENCE.map(
    (section) =>
      `<tr class="group"><th colspan="3">${esc(section.title)}</th></tr>` +
      section.entries
        .map(
          (e) => `<tr>
            <td><code>${esc(e.js)}</code></td>
            <td><code class="kw">${esc(e.word)}</code></td>
            <td class="code-cell">${highlight(e.example, malluLanguage)}</td>
          </tr>`,
        )
        .join(''),
  ).join('');
  return `<table class="ref mapping"><thead><tr><th>JavaScript</th><th>MalluScript</th><th>Example</th></tr></thead><tbody>${rows}</tbody></table>`;
}

document.querySelectorAll<HTMLElement>('[data-ref]').forEach((el) => {
  switch (el.dataset.ref) {
    case 'list':
      el.innerHTML = refTable(methodEntries.filter((e) => e.word === 'neelam' || e.word in LIST_METHODS));
      break;
    case 'string':
      el.innerHTML = refTable(
        methodEntries.filter((e) => e.word === 'neelam' || e.word in STRING_METHODS),
        (e) => STRING_EXAMPLES[e.word] ?? e.example,
      );
      break;
    case 'builtin':
      el.innerHTML = refTable(REFERENCE.flatMap((s) => s.entries).filter((e) => e.kind === 'builtin'));
      break;
    case 'all':
      el.innerHTML = fullMapping();
      break;
  }
});

// ---------- table of contents: highlight the current section, toggle on mobile ----------

const toc = document.getElementById('toc')!;
const tocLinks = new Map<string, HTMLAnchorElement>();
toc.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => tocLinks.set(a.hash.slice(1), a));

const visible = new Set<string>();
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target.id);
      else visible.delete(entry.target.id);
    }
    // The first section (in page order) that is on screen wins.
    const current = [...tocLinks.keys()].find((id) => visible.has(id));
    if (!current) return;
    tocLinks.forEach((a, id) => a.classList.toggle('active', id === current));
  },
  { rootMargin: '-80px 0px -55% 0px' },
);
document.querySelectorAll('main section[id]').forEach((s) => observer.observe(s));

const toggle = document.getElementById('toc-toggle')!;
toggle.addEventListener('click', () => {
  const headerBottom = document.querySelector('.topbar')!.getBoundingClientRect().bottom;
  toc.style.setProperty('--toc-top', `${Math.round(headerBottom)}px`);
  const open = toc.classList.toggle('open');
  toggle.setAttribute('aria-expanded', String(open));
});
toc.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('a')) {
    toc.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  }
});

initThemeToggle(document.getElementById('theme-btn') as HTMLButtonElement);

initAnalytics();
