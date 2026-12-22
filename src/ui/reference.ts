/** The language reference, used by the cheat sheet and by editor autocomplete. */

export interface RefEntry {
  word: string;
  js: string;
  meaning: string;
  example: string;
  kind: 'keyword' | 'builtin' | 'method';
}

export interface RefSection {
  title: string;
  entries: RefEntry[];
}

const k = (word: string, js: string, meaning: string, example: string): RefEntry => ({ word, js, meaning, example, kind: 'keyword' });
const b = (word: string, js: string, meaning: string, example: string): RefEntry => ({ word, js, meaning, example, kind: 'builtin' });
const m = (word: string, js: string, meaning: string, example: string): RefEntry => ({ word, js, meaning, example, kind: 'method' });

export const REFERENCE: RefSection[] = [
  {
    title: 'Variables',
    entries: [
      k('vekku', 'let', '"keep / put"', 'vekku x = 5'),
      k('urappa', 'const', '"for sure"', 'urappa PI = 3.14'),
    ],
  },
  {
    title: 'Conditions & loops — condition first, like Malayalam',
    entries: [
      k('aanenkil', 'if', '"if it is"', 'x > 5 aanenkil { }'),
      k('allenkil', 'else', '"otherwise"', '} allenkil { }'),
      k('ullidatholam', 'while', '"as long as"', 'x < 10 ullidatholam { }'),
      k('oro … muthal … vare', 'for (range)', '"each … from … to"', 'oro i 1 muthal 10 vare { }'),
      k('oro … il', 'for…of', '"each … in"', 'oro x list il { }'),
      k('mathi', 'break', '"enough"', 'mathi'),
      k('vittekk', 'continue', '"skip it"', 'vittekk'),
    ],
  },
  {
    title: 'Functions',
    entries: [
      k('pani', 'function', '"work / job"', 'pani add(a, b) { }'),
      k('thirichu', 'return', '"back"', 'thirichu a + b'),
    ],
  },
  {
    title: 'Values & logic',
    entries: [
      k('sheri', 'true', '"right"', 'vekku ok = sheri'),
      k('thettu', 'false', '"wrong"', 'vekku ok = thettu'),
      k('onnumilla', 'null', '"nothing"', 'vekku x = onnumilla'),
      k('ariyilla', 'undefined', '"don\'t know"', 'x == ariyilla'),
      k('um', '&&', '"and"', 'a um b'),
      k('allel', '||', '"or"', 'a allel b'),
      k('alla', '!', '"not"', 'alla ok'),
    ],
  },
  {
    title: 'Errors',
    entries: [
      k('nokku', 'try', '"try / look"', 'nokku { }'),
      k('pidi', 'catch', '"catch"', 'pidi (e) { }'),
      k('eriyu', 'throw', '"throw"', 'eriyu "ayyo!"'),
    ],
  },
  {
    title: 'Built-in functions',
    entries: [
      b('parayu', 'console.log', '"say"', 'parayu("Namaskaram")'),
      b('chodikku', 'prompt', '"ask"', 'vekku peru = chodikku("Peru?")'),
      b('sankhya', 'Number', '"number"', 'sankhya("42")'),
      b('vaakku', 'String', '"word / text"', 'vaakku(42)'),
      b('neelam', 'length', '"length"', 'neelam(list)'),
      b('tharam', 'typeof', '"type"', 'tharam(5)  // "sankhya"'),
      b('thakkol', 'Object.keys', '"key"', 'thakkol(obj)'),
      b('bhagyam', 'random int', '"luck"', 'bhagyam(1, 6)'),
      b('kaathirikku', 'sleep', '"wait"', 'kaathirikku(500)'),
      b('kanakku', 'Math', '"maths"', 'kanakku.sqrt(16)'),
    ],
  },
  {
    title: 'List & string methods',
    entries: [
      m('neelam', 'length', '"length"', 'list.neelam'),
      m('cherkku', 'push', '"add"', 'list.cherkku(4)'),
      m('edukku', 'pop', '"take"', 'list.edukku()'),
      m('yojippikku', 'join', '"join"', 'list.yojippikku(", ")'),
      m('undo', 'includes', '"is it there?"', 'list.undo(3)'),
      m('evide', 'indexOf', '"where?"', 'list.evide(3)'),
      m('maattu', 'map', '"change"', 'list.maattu(pani (x) { thirichu x * 2 })'),
      m('arichedukku', 'filter', '"sift out"', 'list.arichedukku(pani (x) { thirichu x > 2 })'),
      m('adukku', 'sort', '"arrange"', 'list.adukku()'),
      m('thirikku', 'reverse', '"turn around"', 'list.thirikku()'),
      m('kashanam', 'slice', '"piece"', 'list.kashanam(1, 3)'),
      m('valuthakku', 'toUpperCase', '"make big"', 'peru.valuthakku()'),
      m('cheruthakku', 'toLowerCase', '"make small"', 'peru.cheruthakku()'),
      m('murikku', 'split', '"cut"', '"a,b".murikku(",")'),
      m('vrithiyakku', 'trim', '"clean"', '"  hi ".vrithiyakku()'),
      m('maattiyezhuthu', 'replaceAll', '"rewrite"', 's.maattiyezhuthu("a", "b")'),
      m('aavarthikku', 'repeat', '"repeat"', '"ha".aavarthikku(3)'),
    ],
  },
];
