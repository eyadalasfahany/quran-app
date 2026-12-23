import { useSyncExternalStore } from 'react';

/**
 * The quiz change hub. Every write (an answer, a climb step) and «مسح البيانات» notifies it, so the hooks re-read and the
 * rewards engine re-evaluates the medals (`EngineSources.subscribeQuiz`). It holds no data itself.
 */
const listeners = new Set<() => void>();
let version = 0;

export function subscribeQuiz(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Called after each quiz write. A failing listener is logged and never stops the others. */
export function notifyQuiz(): void {
  version += 1;
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch (error) {
      console.warn('Quiz listener failed.', error);
    }
  }
}

/** A change counter: a new value means the quiz data may have changed. */
export function quizVersion(): number {
  return version;
}

/** The hooks' subscription: re-renders on every quiz change. */
export function useQuizVersion(): number {
  return useSyncExternalStore(subscribeQuiz, quizVersion, () => 0);
}

/** Called after «مسح البيانات» removed the personal data: the quiz screens read the empty state again. */
export function resetQuizStore(): void {
  notifyQuiz();
}
