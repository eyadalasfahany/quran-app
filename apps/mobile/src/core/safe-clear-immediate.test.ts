/** Resolves true when a real immediate runs before a 500 ms timer does. */
function immediateRunsAtOnce(): Promise<boolean> {
  return new Promise((resolve) => {
    const late = setTimeout(() => resolve(false), 500);
    setImmediate(() => {
      clearTimeout(late);
      resolve(true);
    });
  });
}

describe('clearImmediate under Jest (jest/safe-clear-immediate.ts)', () => {
  it('ignores an immediate made under fake timers, so real ones still run at once', async () => {
    jest.useFakeTimers();
    const fake = setImmediate(() => undefined);
    jest.useRealTimers();

    clearImmediate(fake);

    await expect(immediateRunsAtOnce()).resolves.toBe(true);
  });

  it('still clears a real immediate', async () => {
    const run = jest.fn();
    clearImmediate(setImmediate(run));
    await immediateRunsAtOnce();
    expect(run).not.toHaveBeenCalled();
  });
});
