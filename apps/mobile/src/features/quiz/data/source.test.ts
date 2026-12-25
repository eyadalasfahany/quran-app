import { quizSourceOf } from './source';

describe('quizSourceOf', () => {
  it('reads the bank from the key', () => {
    expect(quizSourceOf('iman/quran-basic-001')).toBe('iman');
    expect(quizSourceOf('al-fatiha/1/2')).toBe('dorar');
    expect(quizSourceOf('eman/1/2')).toBe('dorar');
  });
});
