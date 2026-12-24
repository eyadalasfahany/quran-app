import { hasSeenHowTo, takeFirstTimeHowTo } from './how-to-store';

function memory() {
  const map = new Map<string, string>();
  return {
    getString: (key: string) => map.get(key),
    set: (key: string, value: string) => void map.set(key, value),
    remove: (key: string) => void map.delete(key),
  };
}

describe('takeFirstTimeHowTo', () => {
  it('is true once, then false for good', () => {
    const kv = memory();
    expect(hasSeenHowTo(kv)).toBe(false);
    expect(takeFirstTimeHowTo(kv)).toBe(true);
    expect(hasSeenHowTo(kv)).toBe(true);
    expect(takeFirstTimeHowTo(kv)).toBe(false);
  });
});
