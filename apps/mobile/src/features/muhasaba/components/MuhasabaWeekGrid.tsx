import { useTranslation } from 'react-i18next';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { formatNumber, formatPercent, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText, useContrastColors, V2Card } from '@/shared/ui';

import { sectionPercent, type MuhasabaDayView } from '../data/day';
import { dateOfKey } from '../data/day-key';
import type { MuhasabaGroup } from '../data/items';
import { weekdayName } from '../dates';

// Friday's deeds close the week, as its own column does (frame «MuhasabaWeek»).
const ROWS: readonly MuhasabaGroup[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'night', 'quran', 'adhkar', 'friday'];
const ROW_HEIGHT = 42;
// The smallest phones give the section names the room.
const NARROW_WINDOW = 360;

/**
 * The week as his table: a row per section and a column per day, Saturday to Friday. Each cell fills with the section's
 * share; a dash means the section is not for that day. A column is one button that opens its day.
 */
export function MuhasabaWeekGrid({ days, today, onOpenDay, testID }: { days: readonly MuhasabaDayView[]; today: string; onOpenDay: (date: string) => void; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;
  const narrow = useWindowDimensions().width < NARROW_WINDOW;
  const cell = narrow ? 18 : 24;
  const locale = useLocale();
  const line = { borderBottomColor: useContrastColors().cardStroke, borderBottomWidth: theme.stroke.hairline };
  const rows = ROWS.filter((group) => days.some((day) => day.sections.some((section) => section.group === group)));
  const center = { alignItems: 'center', height: ROW_HEIGHT, justifyContent: 'center' } as const;

  return (
    <V2Card style={{ flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 0 }} testID={testID}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flex: 1 }}>
        <View style={[{ height: ROW_HEIGHT }, line]} />
        {rows.map((group) => (
          <View key={group} style={[{ height: ROW_HEIGHT, justifyContent: 'center', paddingEnd: 4 }, line]}>
            <UiText adjustsFontSizeToFit maxFontSizeMultiplier={1.2} minimumFontScale={0.7} numberOfLines={1} style={{ fontSize: 14 }} variant="caption" weight={500}>
              {t(`muhasaba.groups.${group}`)}
            </UiText>
          </View>
        ))}
        <View style={{ height: ROW_HEIGHT, justifyContent: 'center' }}>
          <UiText maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ fontSize: 14 }} variant="caption" weight={600}>
            {t('muhasaba.week.total')}
          </UiText>
        </View>
      </View>
      {days.map((day) => {
        const future = day.date > today;
        const name = weekdayName(day.date, locale);
        return (
          <Pressable
            accessibilityLabel={future ? t('muhasaba.dayFuture', { day: name }) : t('muhasaba.week.openDay', { day: name, percent: formatPercent(day.percent, locale) })}
            accessibilityRole="button"
            accessibilityState={{ disabled: future }}
            disabled={future}
            key={day.date}
            onPress={() => onOpenDay(day.date)}
            style={({ pressed }) => ({
              backgroundColor: day.friday ? colors.highlightGold : pressed ? colors.fillSecondary : 'transparent',
              opacity: pressed ? theme.opacity.pressed : 1,
              width: narrow ? 24 : 31,
            })}
            testID={testID ? `${testID}-${day.date}` : undefined}
          >
            <View style={[center, line]}>
              <UiText maxFontSizeMultiplier={1.2} style={day.friday ? { color: colors.goldInk } : undefined} tone="muted" variant="caption" weight={600}>
                {t(`muhasaba.weekdays.${dateOfKey(day.date).getDay()}` as never)}
              </UiText>
            </View>
            {rows.map((group) => {
              const section = day.sections.find((one) => one.group === group);
              return (
                <View key={group} style={[center, line]}>
                  {section === undefined ? (
                    <UiText tone="muted" variant="caption">
                      –
                    </UiText>
                  ) : (
                    <View style={{ backgroundColor: colors.fillSecondary, borderRadius: 8, height: cell, justifyContent: 'flex-end', opacity: future ? theme.opacity.disabled : 1, overflow: 'hidden', width: cell }}>
                      <View style={{ backgroundColor: colors.brand, height: future ? 0 : (cell * sectionPercent(section)) / 100 }} testID={testID ? `${testID}-${day.date}-${group}` : undefined} />
                    </View>
                  )}
                </View>
              );
            })}
            <View style={center}>
              <UiText maxFontSizeMultiplier={1.1} numberOfLines={1} style={{ fontSize: narrow ? 10 : 11 }} variant="caption" weight={600}>
                {future ? '–' : formatNumber(day.percent, locale)}
              </UiText>
            </View>
          </Pressable>
        );
      })}
    </V2Card>
  );
}
