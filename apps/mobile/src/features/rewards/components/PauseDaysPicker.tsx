import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { Chip } from '@/shared/ui/Chip';
import { UiText } from '@/shared/ui/UiText';
import { V2PillButton } from '@/shared/ui/V2PillButton';

import { MAX_PAUSE_DAYS } from '../data/pauses';

const DAYS = Array.from({ length: MAX_PAUSE_DAYS }, (_, index) => index + 1);

/**
 * The excuse's length: one chip per day from 1 to 14, then the start button once a length is chosen. Starting a pause
 * only saves a local range; it is never on the tap path of a read.
 */
export function PauseDaysPicker({ onStart, testID }: { onStart: (days: number) => void; testID?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const [days, setDays] = useState<number | null>(null);

  return (
    <View style={{ gap: 12 }} testID={testID}>
      <UiText variant="subhead" weight={600}>
        {t('rewards.pause.choose')}
      </UiText>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {DAYS.map((value) => (
          <Chip
            key={value}
            label={formatNumber(value, locale)}
            onPress={() => setDays(value)}
            role="radio"
            selected={days === value}
            testID={`pause-days-${value}`}
          />
        ))}
      </View>
      {days === null ? null : (
        <V2PillButton chevron={false} fullWidth label={t('rewards.pause.start')} onPress={() => onStart(days)} testID="pause-start" />
      )}
    </View>
  );
}
