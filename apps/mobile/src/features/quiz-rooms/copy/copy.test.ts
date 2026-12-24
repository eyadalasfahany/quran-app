import { i18n } from '@/core/i18n';

import { effectiveCategories, toggleCategory } from './categories';
import { memberDisplayName } from './member-name';
import { normalizeCode, CODE_LENGTH } from './code';
import { optionsLine } from './options-line';
import { waitingLine } from './waiting-line';
import { DANGER_SECONDS, circlePathData, fractionLeft, secondsLeft, timerSize } from './timer';

const ALL = ['a', 'b', 'c'];
const BASE_OPTIONS = { mode: 'timed', teams: false, seconds: 10, questionCount: 10, memberLimit: 10, categories: [], difficulty: 'mixed' } as const;

describe('memberDisplayName', () => {
  it('shows the typed name, trimmed', () => {
    expect(memberDisplayName('  عمر  ', 'الهلال')).toBe('عمر');
  });

  it('falls back to the icon name when no name is typed or only spaces are', () => {
    expect(memberDisplayName(null, 'الهلال')).toBe('الهلال');
    expect(memberDisplayName('   ', 'النخلة')).toBe('النخلة');
  });
});

describe('normalizeCode', () => {
  it('keeps six digits, Western or Arabic-Indic, and drops everything else', () => {
    expect(normalizeCode('٤٨٢ ٩١٦')).toBe('482916');
    expect(normalizeCode('48-29-16')).toBe('482916');
  });

  it('never keeps more than six digits', () => {
    expect(normalizeCode('12345678')).toHaveLength(CODE_LENGTH);
  });
});

describe('effectiveCategories and toggleCategory', () => {
  it('treats an empty choice as all categories', () => {
    expect(effectiveCategories([], ALL)).toEqual(ALL);
    expect(effectiveCategories(['b'], ALL)).toEqual(['b']);
  });

  it('switching one off from all narrows the choice', () => {
    expect(toggleCategory([], 'b', ALL)).toEqual(['a', 'c']);
  });

  it('switching every category back on returns to all (empty)', () => {
    expect(toggleCategory(['a', 'b'], 'c', ALL)).toEqual([]);
  });

  it('switching a category on adds it to the choice', () => {
    expect(toggleCategory(['a'], 'b', ALL)).toEqual(['a', 'b']);
  });
});

describe('timer helpers', () => {
  it('counts whole seconds left, rounded up, never below zero', () => {
    expect(secondsLeft(10_000, 4_001)).toBe(6);
    expect(secondsLeft(10_000, 12_000)).toBe(0);
  });

  it('gives the share of the question left, clamped', () => {
    expect(fractionLeft(0, 10_000, 5_000)).toBe(0.5);
    expect(fractionLeft(0, 10_000, 99_000)).toBe(0);
    expect(fractionLeft(5, 5, 5)).toBe(0);
  });

  it('draws the ring at the four sizes the frames use', () => {
    expect(timerSize('phone', 'قصير', 1)).toBe(104);
    expect(timerSize('expanded', 'قصير', 1)).toBe(132);
    expect(timerSize('landscape', 'قصير', 1)).toBe(84);
    expect(timerSize('phone', 'x'.repeat(91), 1)).toBe(72);
    expect(timerSize('phone', 'قصير', 1.3)).toBe(72);
  });

  it('builds a closed circle path and marks the danger window at three seconds', () => {
    expect(circlePathData(50, 40)).toContain('A 40 40');
    expect(DANGER_SECONDS).toBe(3);
  });
});

describe('copy in Arabic and English', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('ar');
  });

  it('says the waiting line by the number missing', async () => {
    const t = i18n.getFixedT('ar');
    expect(waitingLine([], t, 'ar')).toBeNull();
    expect(waitingLine(['خالد'], t, 'ar')).toBe('بانتظار خالد');
    expect(waitingLine(['خالد', 'سارة'], t, 'ar')).toBe('بانتظار خالد وسارة');
    expect(waitingLine(['أ', 'ب', 'ج'], t, 'ar')).toBe('بانتظار ٣ لاعبين');
  });

  it('builds the options line in the frame order', () => {
    expect(optionsLine({ ...BASE_OPTIONS }, i18n.getFixedT('ar'), 'ar')).toBe('فردي · ضد الوقت · ١٠ أسئلة · ١٠ ثوانٍ');
    expect(optionsLine({ ...BASE_OPTIONS, questionCount: 20, seconds: 15, mode: 'fastest', teams: true }, i18n.getFixedT('ar'), 'ar')).toBe(
      'فريقان · الأسرع · ٢٠ سؤالًا · ١٥ ثانية',
    );
  });

  it('says the waiting line and the options line in English', () => {
    const t = i18n.getFixedT('en');
    expect(waitingLine(['Khalid'], t, 'en')).toBe('Waiting for Khalid');
    expect(optionsLine({ ...BASE_OPTIONS }, t, 'en')).toBe('Solo · Against the clock · 10 questions · 10 seconds');
  });
});
