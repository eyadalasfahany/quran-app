import type { StreaksView } from './state/contract';
import { streakStatus } from './streak-status';

const summary = { current: 3, longest: 5, total: 9, todayDone: false, atRisk: 'today' as const };

function view(overrides: Partial<StreaksView> = {}): StreaksView {
  return { reading: summary, azkar: summary, azkarToday: { morning: false, evening: false }, activePause: null, ...overrides };
}

describe('streakStatus', () => {
  it('shows a check when the reading day is done', () => {
    expect(streakStatus('reading', view({ reading: { ...summary, todayDone: true, atRisk: 'none' } }))).toEqual({
      key: 'rewards.streak.doneReading',
      done: true,
      start: false,
      icon: 'check',
    });
  });

  it('asks for a page, or for a makeup before noon, while today is open', () => {
    expect(streakStatus('reading', view()).key).toBe('rewards.streak.leftReading');
    expect(streakStatus('reading', view({ reading: { ...summary, atRisk: 'makeup' } })).key).toBe('rewards.streak.makeup');
  });

  it('starts a reading streak at zero days, with the book icon', () => {
    const start = streakStatus('reading', view({ reading: { ...summary, current: 0, atRisk: 'none' } }));
    expect(start).toEqual({ key: 'rewards.streak.startReading', done: false, start: true, icon: 'book' });
  });

  it('starts an Azkar streak at zero days, with the sun icon', () => {
    const start = streakStatus('azkar', view({ azkar: { ...summary, current: 0 } }));
    expect(start).toEqual({ key: 'rewards.streak.startAzkar', done: false, start: true, icon: 'sun' });
  });

  it('shows the moon when only the morning sessions are done, and the sun when only the evening is left', () => {
    expect(streakStatus('azkar', view({ azkarToday: { morning: true, evening: false } }))).toMatchObject({
      key: 'rewards.streak.leftEvening',
      icon: 'moon',
    });
    expect(streakStatus('azkar', view({ azkarToday: { morning: false, evening: true } }))).toMatchObject({
      key: 'rewards.streak.leftMorning',
      icon: 'sun',
    });
  });

  it('checks the Azkar day once both sessions are done', () => {
    expect(streakStatus('azkar', view({ azkar: { ...summary, todayDone: true }, azkarToday: { morning: true, evening: true } }))).toMatchObject({
      key: 'rewards.streak.doneAzkar',
      icon: 'check',
    });
  });
});
