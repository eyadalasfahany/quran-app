import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatPercent, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText, V2Ring } from '@/shared/ui';

import type { MuhasabaDayView } from '../data/day';
import { dateOfKey } from '../data/day-key';
import { weekdayName } from '../dates';

/** The week, Saturday to Friday, as seven small rings (frame «Muhasaba»). A day opens on a tap; days to come are dimmed. */
export function MuhasabaDayStrip({
  days,
  selected,
  today,
  onSelect,
  testID,
}: {
  days: readonly MuhasabaDayView[];
  selected: string;
  today: string;
  onSelect: (date: string) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;
  const locale = useLocale();

  return (
    <View accessibilityLabel={t('muhasaba.days')} accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 2 }} testID={testID}>
      {days.map((day) => {
        const future = day.date > today;
        const active = day.date === selected;
        const name = weekdayName(day.date, locale);
        return (
          <Pressable
            accessibilityLabel={future ? t('muhasaba.dayFuture', { day: name }) : t('muhasaba.dayLabel', { day: name, percent: formatPercent(day.percent, locale) })}
            accessibilityRole="tab"
            accessibilityState={{ disabled: future, selected: active }}
            disabled={future}
            key={day.date}
            onPress={() => onSelect(day.date)}
            style={{
              alignItems: 'center',
              backgroundColor: active ? colors.surfaceRaised : 'transparent',
              borderRadius: 16,
              boxShadow: active ? theme.shadows.card : undefined,
              flex: 1,
              gap: 4,
              paddingVertical: theme.space[2],
            }}
            testID={testID ? `${testID}-${day.date}` : undefined}
          >
            <UiText maxFontSizeMultiplier={1.3} style={day.friday ? { color: colors.goldInk } : undefined} tone={active ? 'ink' : 'muted'} variant="label" weight={active ? 600 : 500}>
              {t(`muhasaba.weekdays.${dateOfKey(day.date).getDay()}` as never)}
            </UiText>
            <View style={{ opacity: future ? theme.opacity.disabled : 1 }}>
              <V2Ring progress={future ? 0 : day.percent / 100} size={34} stroke={4} testID={testID ? `${testID}-${day.date}-ring` : undefined} track={colors.fillSecondary} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
