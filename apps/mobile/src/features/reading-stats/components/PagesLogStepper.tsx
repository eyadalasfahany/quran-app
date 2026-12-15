import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText } from '@/shared/ui';

const MINUS: IconName = { ios: 'minus', android: 'remove' };
const PLUS: IconName = { ios: 'plus', android: 'add' };

/** The round buttons of the stepper are 56 pt, larger than the 44 pt minimum (screens/frames/redesign-v2/ReadingLogSheetV2). */
const STEP_BUTTON = 56;

/**
 * The big stepper of the reading log sheet (ADR 0118, amended; Redesign v2): «−», the day's pages in Amiri 48 with
 * «صفحة/صفحات» under it, and «+». The round buttons are card-filled with a stroke border. Each end stops at its limit and
 * the button there is disabled. Composition only: the parent owns the value.
 */
export function PagesLogStepper({
  value,
  min = 0,
  max = 604,
  onDecrease,
  onIncrease,
  testID = 'pages-log-stepper',
}: {
  value: number;
  min?: number;
  max?: number;
  onDecrease: () => void;
  onIncrease: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const formatted = formatNumber(value, locale);

  const stepButton = (direction: 'minus' | 'plus', disabled: boolean, onPress: () => void) => (
    <Pressable
      accessibilityLabel={direction === 'minus' ? t('readingLog.less') : t('readingLog.more')}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: pressed ? theme.colors.fillSecondary : theme.colors.surfaceRaised,
        borderColor: theme.colors.cardStroke,
        borderRadius: STEP_BUTTON / 2,
        borderWidth: theme.stroke.hairline,
        height: STEP_BUTTON,
        justifyContent: 'center',
        opacity: disabled ? theme.opacity.disabled : 1,
        width: STEP_BUTTON,
      })}
      testID={`${testID}-${direction}`}
    >
      <Icon color={theme.colors.ink} name={direction === 'minus' ? MINUS : PLUS} size={22} />
    </Pressable>
  );

  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 28, justifyContent: 'center' }} testID={testID}>
      {stepButton('minus', value <= min, onDecrease)}
      <View
        accessibilityLabel={t('readingStats.pages', { count: value, n: formatted })}
        accessibilityRole="text"
        style={{ alignItems: 'center', minWidth: 96 }}
        testID={`${testID}-value`}
      >
        <UiText style={{ fontSize: 48, lineHeight: 56 }} testID={`${testID}-number`} variant="displayMd" weight={700}>
          {formatted}
        </UiText>
        <UiText tone="muted" variant="subhead">
          {t('readingLog.unit', { count: value })}
        </UiText>
      </View>
      {stepButton('plus', value >= max, onIncrease)}
    </View>
  );
}
