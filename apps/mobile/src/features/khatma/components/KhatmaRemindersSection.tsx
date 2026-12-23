import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, type IconName, ListRow, ToggleRow, V2ListGroup } from '@/shared/ui';

import { checkKhatmaReminderEnabled } from '../reminders/enable-check';
import { prayerDetail, reminderLabel } from '../reminders/label';
import type { KhatmaReminderDraft } from '../reminders/repository';
import { KhatmaReminderNotice, type KhatmaReminderNoticeState } from './KhatmaReminderNotice';
import { KhatmaReminderSheet } from './KhatmaReminderSheet';
import { KhatmaSectionTitle } from './KhatmaSectionTitle';

const PLUS: IconName = { ios: 'plus', android: 'add' };

/**
 * The «التذكيرات» group of a khatma (frames KhatmaDetails and KhatmaForm). A row shows the time, or the prayer, with its
 * detail, and its switch. Tapping the row text opens KhatmaReminderSheet to edit it; the last row adds one. The section is
 * controlled: it never writes to the database, it hands the whole next list to `onChange`.
 */
export function KhatmaRemindersSection({
  value,
  onChange,
  testID = 'khatma-reminders',
}: {
  value: KhatmaReminderDraft[];
  onChange: (next: KhatmaReminderDraft[]) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  // `draft: null` is a new reminder; the sheet is closed when the whole state is null.
  const [sheet, setSheet] = useState<{ draft: KhatmaReminderDraft | null } | null>(null);
  const [notice, setNotice] = useState<KhatmaReminderNoticeState>({ kind: 'limit', open: false });

  const setEnabled = (reminder: KhatmaReminderDraft, on: boolean) => {
    if (!on) {
      onChange(value.map((item) => (item.id === reminder.id ? { ...item, enabled: false } : item)));
      return;
    }
    void checkKhatmaReminderEnabled({ ...reminder, enabled: true }, value).then((result) => {
      if (result === 'ok') {
        onChange(value.map((item) => (item.id === reminder.id ? { ...item, enabled: true } : item)));
        return;
      }
      setNotice({ kind: result, open: true });
    });
  };

  const editing = sheet?.draft ?? null;

  const saveDraft = (draft: KhatmaReminderDraft) => {
    const exists = value.some((item) => item.id === draft.id);
    onChange(exists ? value.map((item) => (item.id === draft.id ? draft : item)) : [...value, draft]);
    setSheet(null);
  };

  const deleteDraft = (id: string) => {
    onChange(value.filter((item) => item.id !== id));
    setSheet(null);
  };

  return (
    <View style={{ gap: theme.space[2] }} testID={testID}>
      <KhatmaSectionTitle testID={`${testID}-title`} title={t('khatma.reminders.title')} />
      <V2ListGroup>
        {value.map((reminder) => {
          const title = reminderLabel(reminder, t, locale) ?? '—';
          const subtitle = reminder.triggerType === 'clock' ? t('khatma.reminders.daily') : prayerDetail(reminder, t, locale);
          return (
            <ToggleRow
              chevron={false}
              key={reminder.id}
              onPress={() => setSheet({ draft: reminder })}
              onValueChange={(on) => setEnabled(reminder, on)}
              subtitle={subtitle ?? undefined}
              testID={`${testID}-${reminder.id}-switch`}
              title={title}
              value={reminder.enabled}
            />
          );
        })}
        <ListRow
          chevron={false}
          leading={<Icon color={theme.colors.brand} name={PLUS} />}
          onPress={() => setSheet({ draft: null })}
          testID={`${testID}-add`}
          title={t('khatma.reminders.add')}
          titleTone="brand"
        />
      </V2ListGroup>
      {sheet === null ? null : (
        <KhatmaReminderSheet
          onClose={() => setSheet(null)}
          onDelete={editing === null ? undefined : () => deleteDraft(editing.id)}
          onSave={saveDraft}
          siblings={value}
          testID={`${testID}-sheet`}
          value={editing}
        />
      )}
      <KhatmaReminderNotice
        notice={notice}
        onClose={() => setNotice((current) => ({ ...current, open: false }))}
        testID={`${testID}-notice`}
      />
    </View>
  );
}

