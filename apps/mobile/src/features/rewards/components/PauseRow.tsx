import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';
import { V2PillButton } from '@/shared/ui/V2PillButton';

import { PauseDaysPicker } from './PauseDaysPicker';

const PAUSE: IconName = { ios: 'pause.circle', android: 'pause_circle' };
const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };

/**
 * The excuse row: a sick day, a journey, or the days of the menses keep the streak for up to 14 days, and nobody asks
 * why. Pressing it opens the day picker; with a pause running it shows the end date and a button to end it.
 */
export function PauseRow({
  activeUntil,
  needsReading,
  onStart,
  onEnd,
  testID,
}: {
  /** The formatted end date of the running pause, or null. */
  activeUntil: string | null;
  /** The last start was refused because a page is needed first. */
  needsReading: boolean;
  onStart: (days: number) => void;
  onEnd: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <View style={{ gap: 12, paddingHorizontal: 16, paddingVertical: 12 }} testID={testID}>
      <Pressable
        accessibilityLabel={t('rewards.pause.title')}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        style={{ alignItems: 'center', flexDirection: 'row', gap: 12, minHeight: 44 }}
        testID="pause-row"
      >
        <View style={{ flex: 1, gap: 4 }}>
          <UiText variant="subhead" weight={700}>
            {t('rewards.pause.title')}
          </UiText>
          <UiText tone="muted" variant="caption">
            {t('rewards.pause.body')}
          </UiText>
        </View>
        <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={18} />
        <Icon color={colors.gold} name={PAUSE} size={22} />
      </Pressable>
      {activeUntil !== null ? (
        <View style={{ gap: 8 }}>
          <UiText tone="goldInk" variant="caption" weight={600}>
            {t('rewards.pause.until', { date: activeUntil })}
          </UiText>
          <V2PillButton chevron={false} fullWidth label={t('rewards.pause.end')} onPress={onEnd} testID="pause-end" tone="plain" />
        </View>
      ) : null}
      {open && activeUntil === null ? <PauseDaysPicker onStart={onStart} /> : null}
      {needsReading ? (
        <UiText tone="danger" variant="caption">
          {t('rewards.pause.needsReading')}
        </UiText>
      ) : null}
    </View>
  );
}
