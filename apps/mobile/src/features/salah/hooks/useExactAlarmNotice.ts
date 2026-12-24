import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { storage } from '@/core/storage/mmkv';
import { needsExactAlarmAccess } from '@/features/notifications/permission';

import { BELL_PRAYERS, bellStorageKey, getBellEnabled } from '../data/bells';
import { grantExactAlarmAndReplan } from '../data/exact-alarm-grant';

/** Re-renders when any prayer bell changes in MMKV, so the notice follows a bell turned on or off at once. */
function subscribeBells(onChange: () => void): () => void {
  const keys = new Set<string>(BELL_PRAYERS.map((prayer) => bellStorageKey(prayer)));
  const listener = storage.addOnValueChangedListener((key) => {
    if (keys.has(key)) {
      onChange();
    }
  });
  return () => listener.remove();
}

const anyBellOn = (): boolean => BELL_PRAYERS.some((prayer) => getBellEnabled(prayer));

export interface ExactAlarmNotice {
  /** True on Android while a prayer bell is on and exact alarms are denied. Starts false, so nothing flashes. */
  visible: boolean;
  /** Opens the system exact-alarm screen; a grant re-plans the prayer notifications and hides the notice. */
  grant: () => Promise<void>;
}

/**
 * Whether the الصلاة screen should offer exact-alarm access (ADR 0082). The access is read on mount and on each return
 * to the foreground, since the user grants it in the system settings. Only the newest read may write, so a slow read
 * never overrides a newer answer, and a read that resolves after unmount is dropped.
 */
export function useExactAlarmNotice(): ExactAlarmNotice {
  const bellOn = useSyncExternalStore(subscribeBells, anyBellOn);
  const [denied, setDenied] = useState(false);
  const mountedRef = useRef(false);
  const readRef = useRef(0);

  const read = useCallback(async () => {
    readRef.current += 1;
    const id = readRef.current;
    const needed = await needsExactAlarmAccess();
    if (mountedRef.current && id === readRef.current) {
      setDenied(needed);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void read();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void read();
      }
    });
    return () => {
      mountedRef.current = false;
      subscription.remove();
    };
  }, [read]);

  const grant = useCallback(async () => {
    const granted = await grantExactAlarmAndReplan();
    if (!mountedRef.current) {
      return;
    }
    if (granted) {
      // Any read still in flight is older than this grant, so it must not write over it.
      readRef.current += 1;
      setDenied(false);
    } else {
      void read();
    }
  }, [read]);

  return { visible: Platform.OS === 'android' && bellOn && denied, grant };
}
