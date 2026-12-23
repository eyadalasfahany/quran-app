import { randomUUID } from 'expo-crypto';
import { type Href, router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatTime, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { PrayerOffsetPicker } from '@/features/azkar/components/PrayerOffsetPicker';
import { ReminderTriggerPicker } from '@/features/azkar/components/ReminderTriggerPicker';
import { useHasReminderLocation } from '@/features/azkar/reminders/hooks';
import { clockTrigger, formatClockTime, type ReminderPrayer } from '@/features/azkar/reminders/schedule';
import type { ReminderTriggerType } from '@/features/azkar/reminders/reminders-repository';
import { ReminderTimeSheet } from '@/features/settings/components/ReminderTimeSheet';
import { Button, ListRow, UiText, V2ListGroup } from '@/shared/ui';

import { checkKhatmaReminderEnabled } from '../reminders/enable-check';
import type { KhatmaReminderDraft } from '../reminders/repository';
import { KhatmaReminderNotice, type KhatmaReminderNoticeState } from './KhatmaReminderNotice';
import { KhatmaSheet } from './KhatmaSheet';

const SALAH_HREF = '/salah' as Href;

/** A new reminder: on, at a clock time, and no time chosen yet (nothing is recommended). */
function newDraft(): KhatmaReminderDraft {
  return { id: randomUUID(), enabled: true, triggerType: 'clock', clockTime: null, prayer: null, offsetMinutes: null };
}

/** Where the time picker starts: the saved time, or now when none is chosen. Only the picker's starting point. */
function pickerStart(clockTime: string | null): Date {
  const date = new Date();
  const parsed = clockTrigger(clockTime);
  if (parsed !== null) {
    date.setHours(parsed.hour, parsed.minute, 0, 0);
  } else {
    date.setSeconds(0, 0);
  }
  return date;
}

/** Whether the trigger has what it needs: a clock time, or a prayer and an offset. */
function isComplete(draft: KhatmaReminderDraft): boolean {
  if (draft.triggerType === 'clock') {
    return clockTrigger(draft.clockTime) !== null;
  }
  return draft.prayer !== null && draft.offsetMinutes !== null;
}

/** How long the empty modal takes to leave once the sheet has slid away. */
const MODAL_LEAVE_MS = 100;

/**
 * Creates or edits one khatma reminder (frame KhatmaReminderSheet): a trigger, either a clock time or a prayer with an
 * offset, then Save and, for an existing one, Delete. It hands the result to `onSave`; the section writes it. Saving an
 * enabled reminder asks for the permission and checks the khatma budget first, with the same notices as Azkar.
 */
export function KhatmaReminderSheet({
  value,
  onSave,
  onDelete,
  onClose,
  siblings = [],
  testID = 'khatma-reminder-sheet',
}: {
  /** The reminder being edited, or null for a new one. */
  value: KhatmaReminderDraft | null;
  onSave: (draft: KhatmaReminderDraft) => void;
  onDelete?: () => void;
  onClose: () => void;
  /** The other reminders of the khatma (or of the form), for the budget check. */
  siblings?: readonly KhatmaReminderDraft[];
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const [draft, setDraft] = useState<KhatmaReminderDraft>(() => value ?? newDraft());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [notice, setNotice] = useState<KhatmaReminderNoticeState>({ kind: 'limit', open: false });
  const hasLocation = useHasReminderLocation(draft.triggerType === 'prayer_relative');
  const complete = isComplete(draft);

  const changeTrigger = (triggerType: ReminderTriggerType) => {
    setDraft((current) =>
      triggerType === 'clock'
        ? { ...current, triggerType }
        : { ...current, triggerType, offsetMinutes: current.offsetMinutes ?? 0 },
    );
  };

  const save = (closeThen: (action: () => void) => void) => {
    if (!complete) {
      return;
    }
    if (!draft.enabled) {
      closeThen(() => onSave(draft));
      return;
    }
    void checkKhatmaReminderEnabled(draft, siblings).then((result) => {
      if (result === 'ok') {
        closeThen(() => onSave(draft));
        return;
      }
      setNotice({ kind: result, open: true });
    });
  };

  const clockTime = clockTrigger(draft.clockTime);

  return (
    <KhatmaSheet
      actions={({ closeThen }) => (
        <>
          <Button
            disabled={!complete}
            label={t('khatma.reminders.save')}
            onPress={() => save(closeThen)}
            size="regular"
            stretch
            testID={`${testID}-save`}
            variant="primary"
          />
          {value === null || onDelete === undefined ? null : (
            <Button label={t('khatma.reminders.delete')} onPress={() => closeThen(onDelete)} stretch style={{ borderWidth: 0 }} testID={`${testID}-delete`} variant="danger" />
          )}
        </>
      )}
      note={t('khatma.reminders.sheetBody')}
      onClose={onClose}
      testID={testID}
      title={t('khatma.reminders.sheetTitle')}
    >
      {({ closeThen, expand }) => (
        <>
          <ReminderTriggerPicker onChange={changeTrigger} testID={`${testID}-trigger`} value={draft.triggerType} />

          {draft.triggerType === 'clock' ? (
            <View style={{ gap: theme.space[2] }}>
              <V2ListGroup>
                <ListRow
                  onPress={() => {
                    setPickerOpen(true);
                    expand();
                  }}
                  testID={`${testID}-time`}
                  title={t('azkar.reminders.time')}
                  trailing={
                    <UiText tone={clockTime === null ? 'brand' : 'ink'} variant="subhead" weight={600}>
                      {clockTime === null ? t('azkar.reminders.chooseTime') : formatTime(pickerStart(draft.clockTime), locale)}
                    </UiText>
                  }
                />
              </V2ListGroup>
              {pickerOpen ? (
                <ReminderTimeSheet
                  onClose={() => setPickerOpen(false)}
                  onPick={(date) => {
                    setDraft((current) => ({ ...current, clockTime: formatClockTime(date.getHours(), date.getMinutes()) }));
                    setPickerOpen(false);
                  }}
                  testID={`${testID}-picker`}
                  value={pickerStart(draft.clockTime)}
                />
              ) : null}
            </View>
          ) : (
            <PrayerOffsetPicker
              needsLocation={hasLocation === false}
              offsetMinutes={draft.offsetMinutes}
              onOffsetChange={(minutes) => setDraft((current) => ({ ...current, offsetMinutes: minutes }))}
              onOpenLocation={() => {
                // The sheet closes first: a screen pushed now would open underneath it.
                closeThen(() => {
                  onClose();
                  setTimeout(() => router.push(SALAH_HREF), MODAL_LEAVE_MS);
                });
              }}
              onPrayerChange={(prayer: ReminderPrayer) => setDraft((current) => ({ ...current, prayer }))}
              prayer={draft.prayer}
              testID={`${testID}-prayer`}
            />
          )}
          <KhatmaReminderNotice notice={notice} onClose={() => setNotice((current) => ({ ...current, open: false }))} testID={`${testID}-notice`} />
        </>
      )}
    </KhatmaSheet>
  );
}
