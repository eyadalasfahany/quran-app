type Waiting<T> = {
  task: () => Promise<T>;
  isCurrent: () => boolean;
  resolve: (value: T | undefined) => void;
  reject: (error: unknown) => void;
};

/**
 * Runs one task at a time, and keeps only the newest task that waits (ADR 0159 §5). A waiting task that is replaced
 * resolves with `undefined`, and so does one whose query is no longer current when its turn comes: its result is never
 * needed. Used for the hadith query, which runs on the background connection, one at a time.
 */
export function createLatestGate<T>(): (task: () => Promise<T>, isCurrent: () => boolean) => Promise<T | undefined> {
  let busy = false;
  let waiting: Waiting<T> | null = null;

  function next(): void {
    if (busy || waiting === null) {
      return;
    }
    const item = waiting;
    waiting = null;
    if (!item.isCurrent()) {
      item.resolve(undefined);
      next();
      return;
    }
    busy = true;
    item
      .task()
      .then(item.resolve, item.reject)
      .finally(() => {
        busy = false;
        next();
      });
  }

  return (task, isCurrent) =>
    new Promise<T | undefined>((resolve, reject) => {
      waiting?.resolve(undefined);
      waiting = { task, isCurrent, resolve, reject };
      next();
    });
}
