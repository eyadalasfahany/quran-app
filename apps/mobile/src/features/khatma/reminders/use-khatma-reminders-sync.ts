import { useEffect } from 'react';
import { AppState } from 'react-native';

import { resyncKhatmaReminders, resyncKhatmaRemindersIfNeeded } from './resync';

/**
 * Keeps the khatma reminders in step (ADR 0130). Mounted once at the root: a full re-plan on launch (once `enabled`, after
 * the databases are open), then a re-plan on each return to the foreground only when the day, the zone or the location
 * moved. Edits re-plan themselves through `LiveKhatmaReminders`.
 */
export function useKhatmaRemindersSync(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    void resyncKhatmaReminders();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void resyncKhatmaRemindersIfNeeded();
      }
    });
    return () => subscription.remove();
  }, [enabled]);
}
