import ar from '@/core/i18n/locales/ar.json';
import en from '@/core/i18n/locales/en.json';

import { QUESTION_TEXTS, type QuestionId } from './questionTexts';
import { WORSHIP_STEPS, type GuideTab } from './steps';
import { WORSHIP_TOPICS } from './topics';

const TABS = Object.keys(WORSHIP_STEPS) as GuideTab[];
const IDS = Object.keys(QUESTION_TEXTS) as QuestionId[];
// Private-use characters (U+E000 to U+F8FF) are never in a source's text.
const PRIVATE_USE = /[\uE000-\uF8FF]/;

// Reads a dotted path out of a locale object; undefined when a segment is missing.
function lookup(catalogue: unknown, path: readonly string[]): unknown {
  return path.reduce<unknown>(
    (node, key) => (typeof node === 'object' && node !== null ? (node as Record<string, unknown>)[key] : undefined),
    catalogue,
  );
}

describe('worship guide question texts', () => {
  it('uses every question in a step or a topic', () => {
    const used = new Set<string>([
      ...TABS.flatMap((tab) => WORSHIP_STEPS[tab].flatMap((step) => step.questions ?? [])),
      ...TABS.flatMap((tab) => WORSHIP_TOPICS[tab].flatMap((topic) => topic.questions)),
    ]);
    for (const id of IDS) {
      expect(used.has(id)).toBe(true);
    }
  });

  it.each(IDS)('has a title in both locales for %s, and the Arabic is the page title', (id) => {
    const path = ['worshipGuide', 'questions', id];
    const arabic = lookup(ar, path);
    expect(typeof arabic).toBe('string');
    expect(typeof lookup(en, path)).toBe('string');
    expect(arabic).toBe(QUESTION_TEXTS[id].page.title);
  });

  it.each(IDS)('links %s to a fatwa page on binbaz.org.sa', (id) => {
    expect(QUESTION_TEXTS[id].page.url.startsWith('https://binbaz.org.sa/fatwas/')).toBe(true);
  });

  it.each(IDS)('holds only whole, clean passages for %s', (id) => {
    const { passages } = QUESTION_TEXTS[id];
    expect(passages.length).toBeGreaterThan(0);
    for (const passage of passages) {
      expect(passage.arabic.trim()).not.toBe('');
      expect(passage.arabic).not.toContain('\n');
      expect(PRIVATE_USE.test(passage.arabic)).toBe(false);
    }
  });

  it.each(IDS)('never opens %s with a gap', (id) => {
    expect(QUESTION_TEXTS[id].passages[0]?.gap).toBeFalsy();
  });
});
