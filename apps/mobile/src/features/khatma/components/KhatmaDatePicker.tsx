import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Button, V2Card } from '@/shared/ui';

/**
 * Date picker for a khatma's start or end date: the date version of ReminderTimeSheet. Android shows the platform
 * dialog; on iOS the spinner expands inline under its row, and «إلغاء» / «تم» commit or discard the draft.
 */
export function KhatmaDatePicker({
  value,
  minimumDate,
  onPick,
  onClose,
  testID,
}: {
  value: Date;
  minimumDate: Date;
  onPick: (date: Date) => void;
  onClose: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const [draft, setDraft] = useState(value);

  const handleChange = (_event: DateTimePickerEvent, date?: Date) => {
    if (date !== undefined) {
      setDraft(date);
    }
  };

  if (Platform.OS === 'android') {
    const handleEvent = (event: DateTimePickerEvent, date?: Date) => {
      if (event.type === 'set' && date !== undefined) {
        onPick(date);
      } else {
        onClose();
      }
    };
    return (
      <DateTimePicker
        minimumDate={minimumDate}
        mode="date"
        onChange={handleEvent}
        testID={testID}
        value={value}
      />
    );
  }

  return (
    <V2Card style={{ gap: theme.space[2], marginTop: theme.space[2] }}>
      <DateTimePicker
        display="spinner"
        locale={locale}
        minimumDate={minimumDate}
        mode="date"
        onChange={handleChange}
        testID={testID}
        textColor={theme.colors.ink}
        value={draft}
      />
      <View style={{ flexDirection: 'row', gap: theme.space[3] }}>
        <Button label={t('common.cancel')} onPress={onClose} stretch style={{ flex: 1 }} variant="ghost" />
        <Button
          label={t('common.done')}
          onPress={() => onPick(draft)}
          stretch
          style={{ flex: 1 }}
          testID={testID !== undefined ? `${testID}-done` : undefined}
          variant="primary"
        />
      </View>
    </V2Card>
  );
}
