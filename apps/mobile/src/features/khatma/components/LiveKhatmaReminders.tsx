import { useMemo } from 'react';

import { resyncKhatmaReminders } from '../reminders/resync';
import { draftOf, saveKhatmaReminders } from '../reminders/repository';
import { useKhatmaReminders } from '../reminders/hooks';
import { KhatmaRemindersSection } from './KhatmaRemindersSection';

/**
 * The reminders section bound to one khatma's rows (the details screen). Every change writes the rows, then re-plans the
 * notifications. A row is written only by this component: the section itself never touches the database.
 */
export function LiveKhatmaReminders({ planId, testID = 'khatma-reminders' }: { planId: string; testID?: string }) {
  const reminders = useKhatmaReminders(planId);
  const drafts = useMemo(() => reminders.map(draftOf), [reminders]);

  return (
    <KhatmaRemindersSection
      onChange={(next) => {
        saveKhatmaReminders(planId, next);
        void resyncKhatmaReminders();
      }}
      testID={testID}
      value={drafts}
    />
  );
}
