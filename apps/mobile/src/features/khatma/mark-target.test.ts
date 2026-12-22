import type { KhatmaPlan } from './data/model';
import { markCandidates, markerVerseIds, markTarget, readerMarkPlan, type KhatmaMarkOption } from './mark-target';

const TODAY = '2026-12-22';

function plan(id: string, overrides: Partial<KhatmaPlan> = {}): KhatmaPlan {
  return {
    clientUpdatedAt: 1,
    completedAt: null,
    durationDays: 30,
    endVerseId: 6236,
    id,
    name: null,
    startDate: '2026-12-01',
    startVerseId: 1,
    status: 'active',
    type: 'tilawah',
    ...overrides,
  };
}

describe('markCandidates', () => {
  it('keeps started khatmas whose range contains the ayah, both edges included', () => {
    const plans = [
      plan('whole'),
      plan('juz', { endVerseId: 148, startVerseId: 1 }),
      plan('later', { startVerseId: 149, endVerseId: 6236 }),
    ];

    expect(markCandidates(plans, 148, TODAY).map((p) => p.id)).toEqual(['whole', 'juz']);
    expect(markCandidates(plans, 149, TODAY).map((p) => p.id)).toEqual(['whole', 'later']);
    expect(markCandidates(plans, 1, TODAY).map((p) => p.id)).toEqual(['whole', 'juz']);
  });

  it('leaves out khatmas that start after today, and those that are not active', () => {
    const plans = [
      plan('upcoming', { startDate: '2026-12-23' }),
      plan('startsToday', { startDate: TODAY }),
      plan('done', { status: 'completed' }),
    ];

    expect(markCandidates(plans, 2, TODAY).map((p) => p.id)).toEqual(['startsToday']);
  });
});

describe('markerVerseIds', () => {
  it('takes the furthest logged ayah of each khatma', () => {
    const markers = markerVerseIds([
      { lastVerseId: 10, planId: 'a' },
      { lastVerseId: 40, planId: 'a' },
      { lastVerseId: 7, planId: 'b' },
    ]);

    expect(markers.get('a')).toBe(40);
    expect(markers.get('b')).toBe(7);
    expect(markers.has('c')).toBe(false);
  });
});

describe('markTarget', () => {
  const first = plan('first');
  const second = plan('second');
  const options = (...plans: KhatmaPlan[]): KhatmaMarkOption[] => plans.map((p) => ({ markerVerseId: null, plan: p }));

  it('hides the tile (null) with no candidate', () => {
    expect(markTarget([], null)).toBeNull();
  });

  it('marks the only candidate directly', () => {
    expect(markTarget(options(first), null)).toBe(first);
  });

  it('opens the chooser with two or more candidates', () => {
    expect(markTarget(options(first, second), null)).toBe('pick');
  });

  it('marks the khatma the reader was opened from when it is a candidate', () => {
    expect(markTarget(options(first, second), 'second')).toBe(second);
  });

  it('falls back to the chooser when the opened-from khatma is not a candidate', () => {
    expect(markTarget(options(first, second), 'elsewhere')).toBe('pick');
    expect(markTarget(options(first), 'elsewhere')).toBe(first);
  });
});

describe('readerMarkPlan', () => {
  const older = plan('older', { startDate: '2026-12-01' });
  const newer = plan('newer', { startDate: '2026-12-10' });
  const upcoming = plan('upcoming', { startDate: '2026-12-30' });

  it('follows the khatma the reader was opened from', () => {
    expect(readerMarkPlan([older, newer], 'newer', TODAY)).toBe(newer);
  });

  it('otherwise takes the oldest started khatma', () => {
    expect(readerMarkPlan([upcoming, older, newer], null, TODAY)).toBe(older);
    expect(readerMarkPlan([upcoming], null, TODAY)).toBeNull();
  });
});
