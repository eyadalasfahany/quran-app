import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Button, UiText } from '@/shared/ui';

import { HijriHeroButton } from './HijriHeroButton';

const PREVIOUS = { ios: 'chevron.left', android: 'chevron_left' } as const;
const NEXT = { ios: 'chevron.right', android: 'chevron_right' } as const;

/**
 * The month title with previous and next (screens/, #HijriCalendar; v2 hero): the Amiri month and year, the Gregorian
 * range under it, on the brand gradient with heroInk text. The «اليوم» return sits under the card, on the page, when
 * the calendar is away from today.
 */
export function HijriMonthHeader({
  title,
  subtitle,
  onPrevious,
  onNext,
  onToday,
  testID = 'hijri-month-header',
}: {
  title: string;
  subtitle: string;
  onPrevious: () => void;
  onNext: () => void;
  /** Shown only when the calendar is away from today. */
  onToday?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;

  return (
    <View style={{ gap: theme.space[3] }} testID={testID}>
      <View
        style={{
          alignItems: 'center',
          backgroundImage: `linear-gradient(143deg, ${colors.iconTileStart} 0%, ${colors.iconTileEnd} 71%)`,
          borderRadius: theme.radius.hero,
          flexDirection: 'row',
          gap: theme.space[2],
          padding: theme.space[4],
        }}
      >
        <HijriHeroButton
          icon={PREVIOUS}
          label={t('hijri.previousMonth')}
          mirrorInRtl
          onPress={onPrevious}
          testID={`${testID}-previous`}
        />
        <View style={{ alignItems: 'center', flex: 1, gap: theme.space[1] }}>
          <UiText
            accessibilityRole="header"
            style={{ color: colors.heroInk }}
            testID={`${testID}-title`}
            variant="title"
          >
            {title}
          </UiText>
          <UiText style={{ color: colors.heroInk, opacity: 0.7 }} testID={`${testID}-subtitle`} variant="caption">
            {subtitle}
          </UiText>
        </View>
        <HijriHeroButton
          icon={NEXT}
          label={t('hijri.nextMonth')}
          mirrorInRtl
          onPress={onNext}
          testID={`${testID}-next`}
        />
      </View>
      {onToday ? (
        <View style={{ alignItems: 'center' }}>
          <Button label={t('hijri.today')} onPress={onToday} size="small" testID={`${testID}-today`} variant="ghost" />
        </View>
      ) : null}
    </View>
  );
}
