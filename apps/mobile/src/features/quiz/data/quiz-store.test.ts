import { notifyQuiz, quizVersion, resetQuizStore, subscribeQuiz } from './quiz-store';

describe('quiz store', () => {
  it('counts each change and tells every listener', () => {
    const first = jest.fn();
    const second = jest.fn();
    const unsubscribeFirst = subscribeQuiz(first);
    subscribeQuiz(second);

    const before = quizVersion();
    notifyQuiz();
    expect(quizVersion()).toBe(before + 1);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);

    unsubscribeFirst();
    notifyQuiz();
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);
  });

  it('keeps the other listeners when one throws', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const healthy = jest.fn();
    subscribeQuiz(() => {
      throw new Error('fixture failure');
    });
    subscribeQuiz(healthy);

    notifyQuiz();
    expect(healthy).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('notifies on a reset, after «مسح البيانات»', () => {
    const listener = jest.fn();
    const unsubscribe = subscribeQuiz(listener);
    resetQuizStore();
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});
