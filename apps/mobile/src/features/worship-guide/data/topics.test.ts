import ar from '@/core/i18n/locales/ar.json';
import en from '@/core/i18n/locales/en.json';

import { QUESTION_TEXTS } from './questionTexts';
import { WORSHIP_STEPS, type GuideTab } from './steps';
import { WORSHIP_TOPICS } from './topics';

const TABS = Object.keys(WORSHIP_STEPS) as GuideTab[];

// Reads a dotted path out of a locale object; undefined when a segment is missing.
function lookup(catalogue: unknown, path: readonly string[]): unknown {
  return path.reduce<unknown>(
    (node, key) => (typeof node === 'object' && node !== null ? (node as Record<string, unknown>)[key] : undefined),
    catalogue,
  );
}

describe('worship guide topics', () => {
  it.each(TABS)('has unique topic ids in %s', (tab) => {
    const ids = WORSHIP_TOPICS[tab].map((topic) => topic.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(TABS)('uses only known questions in %s, and no question twice in one topic', (tab) => {
    for (const topic of WORSHIP_TOPICS[tab]) {
      expect(new Set(topic.questions).size).toBe(topic.questions.length);
      for (const id of topic.questions) {
        expect(Object.keys(QUESTION_TEXTS)).toContain(id);
      }
    }
  });

  it.each(TABS)('has a title in both locales for every topic of %s', (tab) => {
    for (const topic of WORSHIP_TOPICS[tab]) {
      const path = ['worshipGuide', 'topics', topic.id];
      expect(typeof lookup(ar, path)).toBe('string');
      expect(typeof lookup(en, path)).toBe('string');
    }
  });

  it('has no topics for the fasting guide', () => {
    expect(WORSHIP_TOPICS.siyam).toEqual([]);
  });
});
