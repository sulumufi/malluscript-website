import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { compile } from 'malluscript';
import { runMallu } from './helpers';

// Every code example in docs.html must keep working as the language changes.
const html = readFileSync('docs.html', 'utf8');
const decode = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

const blocks = [...html.matchAll(/<pre class="mallu"([^>]*)>([\s\S]*?)<\/pre>/g)].map((m, i) => ({
  attrs: m[1],
  code: decode(m[2]),
  name: `#${i + 1}: ${decode(m[2]).split('\n')[0].slice(0, 50)}`,
}));

describe('docs.html examples', () => {
  test('there are examples', () => expect(blocks.length).toBeGreaterThan(30));

  for (const b of blocks) {
    test(b.name, async () => {
      expect(compile(b.code).error?.format() ?? null).toBeNull();
      if (b.attrs.includes('data-run="no"') || b.attrs.includes('data-test="skip"')) return;
      const { error } = await runMallu(b.code);
      if (b.attrs.includes('data-expect="error"')) expect(error).not.toBeNull();
      else expect(error).toBeNull();
    });
  }
});
