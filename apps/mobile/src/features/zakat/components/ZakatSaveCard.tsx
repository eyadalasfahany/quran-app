import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, Switch, View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { formatHijriDate } from '@/core/i18n/dates';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { useTheme } from '@/core/theme';
import { getHijriAdjustDays } from '@/features/hijri/data/adjustment';
import { nextHijriAnniversary } from '@/features/hijri/data/next-hijri-anniversary';
import { ensureReminderPermission } from '@/features/notifications/permission';
import { Button, ConfirmDialog, Icon, UiText, V2Card, V2PillButton, type IconName } from '@/shared/ui';

import type { SavedZakatDate } from '../data/zakat-date-repository';

const BELL: IconName = { ios: 'bell', android: 'notifications' };
const PERMISSION_ICON = { ios: 'bell.slash', android: 'notifications_off' } as const;

/**
 * Save today's Hijri date as the start of the zakat year, or show the saved date with the reminder toggle.
 * Unsaved + hawl not complete uses the ZakatV2HawlNotYet copy. Saved uses ZakatV2Saved.
 */
export function ZakatSaveCard({
  saved,
  hawlComplete,
  reminderOn,
  onSave,
  onClear,
  onReminderChange,
}: {
  saved: SavedZakatDate | null;
  hawlComplete: boolean | null;
  reminderOn: boolean;
  onSave: () => void | Promise<void>;
  onClear: () => void;
  onReminderChange: (on: boolean) => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const [deniedOpen, setDeniedOpen] = useState(false);
  const adjust = getHijriAdjustDays();

  const turnReminder = (on: boolean) => {
    if (!on) {
      onReminderChange(false);
      return;
    }
    void ensureReminderPermission().then((granted) => {
      if (granted) {
        onReminderChange(true);
        return;
      }
      setDeniedOpen(true);
    });
  };

  const saveToday = () => {
    void (async () => {
      await onSave();
      const granted = await ensureReminderPermission();
      if (granted) {
        onReminderChange(true);
        return;
      }
      onReminderChange(false);
      setDeniedOpen(true);
    })();
  };

  if (saved === null) {
    const notYet = hawlComplete === false;
    return (
      <>
        <V2Card style={{ gap: 12 }} testID="zakat-save" variant="gold">
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
            <Icon color={theme.colors.goldInk} name={BELL} size={16} />
            <UiText variant="subhead" weight={600}>
              {notYet ? t('zakat.save.unsavedTitle') : t('zakat.save.saveToday')}
            </UiText>
          </View>
          <UiText variant="body">
            {notYet ? t('zakat.save.unsavedNote') : t('zakat.save.dateOnlyNote')}
          </UiText>
          <V2PillButton
            chevron={false}
            fullWidth
            icon={BELL}
            label={t('zakat.save.saveToday')}
            onPress={saveToday}
            testID="zakat-save-today"
          />
        </V2Card>
        <ConfirmDialog
          cancelLabel={t('common.cancel')}
          confirmLabel={t('common.openSettings')}
          icon={PERMISSION_ICON}
          message={t('settings.reminders.permissionDeniedBody')}
          onCancel={() => setDeniedOpen(false)}
          onConfirm={() => {
            setDeniedOpen(false);
            void Linking.openSettings();
          }}
          testID="zakat-save-denied"
          title={t('settings.reminders.permissionDeniedTitle')}
          visible={deniedOpen}
        />
      </>
    );
  }

  const startLabel = formatHijriDate(saved.savedAt, locale, adjust);
  const anniversary = nextHijriAnniversary(saved.savedAt, adjust);
  const anniversaryLabel = formatHijriDate(anniversary, locale, adjust);

  return (
    <>
      <V2Card style={{ gap: 12 }} testID="zakat-save" variant="gold">
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
          <Icon color={theme.colors.goldInk} name={BELL} size={16} />
          <UiText variant="subhead" weight={600}>
            {t('zakat.save.savedTitle')}
          </UiText>
        </View>
        <View style={{ gap: 2 }}>
          <UiText tone="muted" variant="caption">
            {t('zakat.save.start')}
          </UiText>
          <UiText testID="zakat-save-start" variant="title">
            {startLabel}
          </UiText>
          <UiText tone="muted" variant="caption">
            {t('zakat.save.completes', { date: anniversaryLabel })}
          </UiText>
        </View>
        <View style={{ backgroundColor: theme.colors.line, height: theme.stroke.hairline }} />
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <UiText variant="subhead">{t('zakat.reminder.toggle')}</UiText>
            <UiText tone="muted" variant="caption">
              {t('zakat.reminder.note')}
            </UiText>
          </View>
          <Switch
            accessibilityLabel={t('zakat.reminder.toggle')}
            accessibilityRole="switch"
            accessibilityState={{ checked: reminderOn }}
            ios_backgroundColor={theme.colors.fillSecondary}
            onValueChange={turnReminder}
            testID="zakat-reminder-toggle"
            thumbColor={Platform.OS === 'ios' ? undefined : reminderOn ? theme.colors.surfaceRaised : theme.colors.inkMuted}
            trackColor={{ false: theme.colors.fillSecondary, true: theme.colors.brand }}
            value={reminderOn}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button
              label={t('zakat.save.resave')}
              onPress={saveToday}
              size="small"
              stretch
              testID="zakat-save-again"
              variant="secondary"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label={t('zakat.save.clear')}
              onPress={onClear}
              size="small"
              stretch
              testID="zakat-save-clear"
              variant="danger"
            />
          </View>
        </View>
      </V2Card>
      <ConfirmDialog
        cancelLabel={t('common.cancel')}
        confirmLabel={t('common.openSettings')}
        icon={PERMISSION_ICON}
        message={t('settings.reminders.permissionDeniedBody')}
        onCancel={() => setDeniedOpen(false)}
        onConfirm={() => {
          setDeniedOpen(false);
          void Linking.openSettings();
        }}
        testID="zakat-save-denied"
        title={t('settings.reminders.permissionDeniedTitle')}
        visible={deniedOpen}
      />
    </>
  );
}

export function readZakatReminderOn(): boolean {
  return storage.getBoolean(storageKeys.zakat.reminder) === true;
}
