import ar from '@/core/i18n/locales/ar.json';
import en from '@/core/i18n/locales/en.json';

import { SOURCE_PAGES, SOURCE_QUOTES, type SourceQuoteId } from './sourceTexts';
import { QUESTION_TEXTS } from './questionTexts';
import { WORSHIP_STEPS, type GuideTab } from './steps';
import { WORSHIP_TEXTS } from './texts';

const TABS = Object.keys(WORSHIP_STEPS) as GuideTab[];

// Reads a dotted path out of a locale object; undefined when a segment is missing.
function lookup(catalogue: unknown, path: readonly string[]): unknown {
  return path.reduce<unknown>(
    (node, key) => (typeof node === 'object' && node !== null ? (node as Record<string, unknown>)[key] : undefined),
    catalogue,
  );
}

describe('worship guide steps', () => {
  it('lists the steps of each tab in order', () => {
    expect(WORSHIP_STEPS.umrah.map((step) => step.id)).toEqual([
      'prepare',
      'ihram',
      'arrive',
      'tawaf',
      'tawafRakahs',
      'sai',
      'halq',
      'after',
    ]);
    expect(WORSHIP_STEPS.hajj.map((step) => step.id)).toEqual([
      'ihram',
      'mina',
      'arafah',
      'muzdalifah',
      'aqabah',
      'hady',
      'halq',
      'ifadah',
      'sai',
      'tashreeq',
      'wada',
    ]);
    expect(WORSHIP_STEPS.siyam.map((step) => step.id)).toEqual(['hilal', 'niyyah', 'suhur', 'imsak', 'insult', 'iftar']);
  });

  it.each(TABS)('has unique step ids in %s', (tab) => {
    const ids = WORSHIP_STEPS[tab].map((step) => step.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(TABS)('has a title in both locales for every step of %s', (tab) => {
    for (const step of WORSHIP_STEPS[tab]) {
      const path = ['worshipGuide', tab, 'steps', step.id, 'title'];
      expect(typeof lookup(ar, path)).toBe('string');
      expect(typeof lookup(en, path)).toBe('string');
    }
  });

  it.each(TABS)('points only at known quotes and texts in %s', (tab) => {
    for (const step of WORSHIP_STEPS[tab]) {
      expect(Object.keys(SOURCE_QUOTES)).toContain(step.quote);
      for (const text of step.texts ?? []) {
        expect(Object.keys(WORSHIP_TEXTS)).toContain(text);
      }
    }
  });

  it.each(TABS)('gives every step of %s a quote', (tab) => {
    for (const step of WORSHIP_STEPS[tab]) {
      expect(Object.keys(SOURCE_QUOTES)).toContain(step.quote);
    }
  });

  it.each(TABS)('has a known question for every question of a step in %s', (tab) => {
    for (const step of WORSHIP_STEPS[tab]) {
      for (const id of step.questions ?? []) {
        expect(Object.keys(QUESTION_TEXTS)).toContain(id);
      }
    }
  });

  it('gives every quote a page that is a known source page', () => {
    for (const quote of Object.values(SOURCE_QUOTES)) {
      expect(Object.keys(SOURCE_PAGES)).toContain(quote.page);
    }
  });

  it('uses every source quote in exactly one step', () => {
    const used = TABS.flatMap((tab) => WORSHIP_STEPS[tab].map((step) => step.quote as SourceQuoteId));
    for (const id of Object.keys(SOURCE_QUOTES) as SourceQuoteId[]) {
      expect(used.filter((quote) => quote === id)).toHaveLength(1);
    }
  });
});
