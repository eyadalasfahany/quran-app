import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, UiText } from '@/shared/ui';
import { spokenComma } from '@/shared/ui/v2-tone';
import type { WeekDay } from '../stats/statistics';
import { dayMidday } from '../stats/chart-labels';

const CHECK = { ios: 'checkmark', android: 'check' } as const;
const CIRCLE = 28;

/** The weekday's name in the locale, e.g. «السبت» or «Saturday». */
function weekdayName(date: string, locale: 'ar' | 'en', style: 'long' | 'narrow'): string {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en', { weekday: style }).format(new Date(dayMidday(date)));
}

/**
 * The week as seven circles, Saturday first. A read day has a brand circle with a check; any other day has an empty
 * ring. The state is in the icon and the spoken label, never only in the colour. Today's letter is bolder.
 */
export function WeekCircles({ days, today, testID = 'week-circles' }: { days: readonly WeekDay[]; today: string; testID?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const { colors } = theme;

  return (
    <View style={{ flexDirection: 'row' }} testID={testID}>
      {days.map((day) => {
        const isToday = day.date === today;
        const state = day.read ? 'week.read' : day.future ? 'week.future' : 'week.unread';
        const label = `${weekdayName(day.date, locale, 'long')}${spokenComma(locale)}${t(`myQuran.dashboard.${state}`)}`;
        return (
          <View
            accessible
            accessibilityLabel={label}
            accessibilityRole="image"
            key={day.date}
            style={{ alignItems: 'center', flex: 1, gap: 6 }}
            testID={`${testID}-${day.date}`}
          >
            <View
              style={{
                alignItems: 'center',
                backgroundColor: day.read ? colors.brand : undefined,
                borderColor: colors.cardStroke,
                borderRadius: CIRCLE / 2,
                borderWidth: day.read ? 0 : 1.5,
                height: CIRCLE,
                justifyContent: 'center',
                width: CIRCLE,
              }}
              testID={`${testID}-circle-${day.date}`}
            >
              {day.read ? <Icon color={colors.onBrand} name={CHECK} size={14} /> : null}
            </View>
            <UiText tone={isToday ? 'ink' : 'muted'} variant="label" weight={isToday ? 600 : 400}>
              {weekdayName(day.date, locale, 'narrow')}
            </UiText>
          </View>
        );
      })}
    </View>
  );
}
