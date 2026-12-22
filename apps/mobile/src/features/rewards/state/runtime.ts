import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';

import { openContentDb } from '@/core/db/content/open';
import { openUserDb } from '@/core/db/user/open';
import { storage } from '@/core/storage/mmkv';
import { getHijriAdjustDays } from '@/features/hijri/data/adjustment';
import { toHijri } from '@/features/hijri/data/hijri-date';
import { readDiscoverState, subscribeDiscover } from '@/features/discover/store';
import { BELL_PRAYERS, bellStorageKey, getBellEnabled } from '@/features/salah/data/bells';
import { savedPrayerCoordinates } from '@/features/salah/data/prayer-coordinates';

import { subscribePauses } from '../data/pauses';
import { subscribeActivity } from '../recording/buffer';
import { setPageCountedHook } from '../recording/page-turns';
import { mmkvFlagStore } from './flags';
import { currentEngine, setCurrentEngine } from './hub';
import { RewardsEngine, type EngineDeps, type EngineSources } from './engine';

/** Every field is optional: the app passes none, tests pass fakes. */
export type StartRewardsOptions = Partial<EngineDeps>;

/** True when a prayer bell is on and the OS allows notifications (read asynchronously). */
async function readPrayerNotifications(): Promise<boolean> {
  if (!BELL_PRAYERS.some((prayer) => getBellEnabled(prayer))) {
    return false;
  }
  const permission = await Notifications.getPermissionsAsync();
  return permission.granted;
}

const liveSources: EngineSources = {
  subscribeActivity,
  subscribePauses: (listener) => subscribePauses(() => listener()),
  subscribeDiscover,
  subscribePrayerBells: (listener) => {
    const keys = new Set(BELL_PRAYERS.map(bellStorageKey));
    const subscription = storage.addOnValueChangedListener((key) => {
      if (keys.has(key)) {
        listener();
      }
    });
    return () => subscription.remove();
  },
  subscribeForeground: (listener) => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        listener();
      }
    });
    return () => subscription.remove();
  },
  setPageHook: (hook) => setPageCountedHook(hook ?? (() => undefined)),
};

function resolveDeps(options: StartRewardsOptions): EngineDeps {
  // Each database is opened only when the caller did not pass one, so a test never touches the device databases.
  return {
    db: options.db ?? openUserDb().executor,
    contentDb: options.contentDb ?? openContentDb().executor,
    now: options.now ?? Date.now,
    sources: options.sources ?? liveSources,
    flags: options.flags ?? mmkvFlagStore,
    readPrayerNotifications: options.readPrayerNotifications ?? readPrayerNotifications,
    coords: options.coords ?? savedPrayerCoordinates,
    hijriOf: options.hijriOf ?? ((date) => toHijri(date, getHijriAdjustDays())),
    discoverDone: options.discoverDone ?? (() => new Set(readDiscoverState().done)),
    // react-native no longer ships InteractionManager, so the first run waits for one timer tick instead: after the first
    // frame, never on the launch path.
    afterInteractions: options.afterInteractions ?? ((run) => {
      setTimeout(run, 0);
    }),
    schedule: options.schedule ?? ((run, ms) => setTimeout(run, ms)),
    cancel: options.cancel ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>)),
  };
}

/**
 * Starts the rewards runtime and returns its stop function. Calling it again while it runs returns the same runtime's stop.
 * `RewardsRuntime` calls it when the databases are ready.
 */
export function startRewards(options: StartRewardsOptions = {}): () => void {
  const running = currentEngine();
  if (running !== null && running.isRunning()) {
    return () => {
      running.stop();
      setCurrentEngine(null);
    };
  }
  const engine = new RewardsEngine(resolveDeps(options));
  setCurrentEngine(engine);
  const stop = engine.start();
  return () => {
    stop();
    if (currentEngine() === engine) {
      setCurrentEngine(null);
    }
  };
}
