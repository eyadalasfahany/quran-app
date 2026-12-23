import type { RewardsEngine } from './engine';

/** The engine the hooks read. Null until `startRewards` runs, and after it stops. */
let current: RewardsEngine | null = null;
const listeners = new Set<() => void>();

export function currentEngine(): RewardsEngine | null {
  return current;
}

export function setCurrentEngine(engine: RewardsEngine | null): void {
  current = engine;
  notifyViews();
}

/** Every hook subscribes here: the engine calls `notifyViews` after each change it publishes. */
export function subscribeViews(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyViews(): void {
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch (error) {
      console.warn('Rewards listener failed.', error);
    }
  }
}
