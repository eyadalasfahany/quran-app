import type { SurahVerse } from '../hooks/useSurahVerses';
import type { RepeatRange } from '../repeat';
import { rangeNumbers, rangeText, repeatLabels, sleepLabels, type Translate } from './player-option-labels';

// A translator that echoes the key and its values, so each assertion names the key it came from.
const t: Translate = (key, options) => (options ? `${key}${JSON.stringify(options)}` : key);

const verses: SurahVerse[] = [
  { id: 10, number: 1 },
  { id: 11, number: 2 },
  { id: 12, number: 3 },
];

function range(count: number, fromVerseId = 10, toVerseId = 12): RepeatRange {
  return { fromVerseId, toVerseId, count, done: 0 };
}

describe('rangeNumbers', () => {
  it('gives the first and last ayah numbers of a range in the surah', () => {
    expect(rangeNumbers(verses, range(1, 11, 12))).toEqual({ from: 2, to: 3 });
  });

  it('is null when an end is not in the surah', () => {
    expect(rangeNumbers(verses, range(1, 10, 999))).toBeNull();
  });
});

describe('rangeText', () => {
  it('shows the set range', () => {
    expect(rangeText(verses, range(1, 11, 12), 3, t, 'ar')).toBe('player.options.range{"from":"٢","to":"٣"}');
  });

  it('shows the whole surah when no range is set', () => {
    expect(rangeText(verses, null, 3, t, 'ar')).toBe('player.options.range{"from":"١","to":"٣"}');
  });

  it('says the range is empty when no surah is loaded', () => {
    expect(rangeText([], null, 0, t, 'ar')).toBe('player.options.rangeEmpty');
  });
});

describe('repeatLabels', () => {
  it('shows the title when repeat is off', () => {
    expect(repeatLabels(null, 'range', t, 'ar')).toEqual({
      accessibilityLabel: 'player.options.repeatLabel',
      label: 'player.options.repeat',
    });
  });

  it('names the count and the range when a count is set', () => {
    const labels = repeatLabels(range(3), 'الآيات', t, 'ar');

    expect(labels.label).toBe('player.repeat.label{"count":"player.repeat.times{\\"count\\":\\"٣\\"}"}');
    expect(labels.accessibilityLabel).toContain('player.repeat.spoken');
  });

  it('uses the forever label for an endless repeat', () => {
    expect(repeatLabels(range(Infinity), 'r', t, 'ar').label).toContain('player.repeat.forever');
  });
});

describe('sleepLabels', () => {
  it('is the title and not armed when the timer is off', () => {
    expect(sleepLabels('off', null, t, 'ar')).toEqual({ armed: false, label: 'player.options.sleep', spoken: '' });
  });

  it('is armed at the end of the surah', () => {
    expect(sleepLabels('endOfSurah', null, t, 'ar')).toEqual({
      armed: true,
      label: 'player.sleep.endOfSurah',
      spoken: 'player.sleep.endOfSurah',
    });
  });

  it('shows the minutes left when a timer runs', () => {
    const labels = sleepLabels('minutes15', 15, t, 'en');

    expect(labels.armed).toBe(true);
    expect(labels.label).toBe('player.sleep.remaining{"minutes":"15"}');
    expect(labels.spoken).toBe('player.sleep.remainingLong{"minutes":"15"}');
  });
});
