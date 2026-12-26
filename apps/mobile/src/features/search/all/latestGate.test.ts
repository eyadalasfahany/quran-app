import { createLatestGate } from './latestGate';

/** A task that finishes when the test says so. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('createLatestGate (one hadith query in flight, ADR 0159 §5)', () => {
  it('never runs two tasks at once', async () => {
    const gate = createLatestGate<string>();
    let running = 0;
    let peak = 0;
    const work = (name: string) => async () => {
      running += 1;
      peak = Math.max(peak, running);
      await flush();
      running -= 1;
      return name;
    };

    await Promise.all([gate(work('a'), () => true), gate(work('b'), () => true)]);
    expect(peak).toBe(1);
  });

  it('keeps only the newest waiting task: the ones it replaced resolve with nothing and never run', async () => {
    const gate = createLatestGate<string>();
    const first = deferred<string>();
    const ran: string[] = [];

    const running = gate(() => first.promise, () => true);
    const second = gate(async () => (ran.push('second'), 'second'), () => true);
    const third = gate(async () => (ran.push('third'), 'third'), () => true);

    expect(await second).toBeUndefined();
    first.resolve('first');
    expect(await running).toBe('first');
    expect(await third).toBe('third');
    expect(ran).toEqual(['third']);
  });

  it('skips a waiting task whose query has gone stale by its turn', async () => {
    const gate = createLatestGate<string>();
    const first = deferred<string>();
    let current = true;
    const running = gate(() => first.promise, () => true);
    const waiting = gate(async () => 'stale', () => current);

    current = false;
    first.resolve('done');
    await running;
    expect(await waiting).toBeUndefined();
  });

  it('still runs the next task after a task fails, and passes the failure on', async () => {
    const gate = createLatestGate<string>();
    const failing = gate(async () => {
      throw new Error('boom');
    }, () => true);
    await expect(failing).rejects.toThrow('boom');
    await expect(gate(async () => 'after', () => true)).resolves.toBe('after');
  });
});
