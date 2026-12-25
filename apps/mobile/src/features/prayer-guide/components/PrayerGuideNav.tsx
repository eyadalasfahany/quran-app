import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, IconButton, UiText } from '@/shared/ui';

const PREVIOUS = { ios: 'chevron.left', android: 'chevron_left' } as const;
const FORWARD = { ios: 'chevron.right', android: 'chevron_right' } as const;

export type PrayerGuideNextAction = 'next' | 'nextTopic' | 'toSalah' | 'finish';

/**
 * The bottom row: a round previous control and the primary pill. The pill reads «الخطوة التالية», «الموضوع التالي» in
 * أحكام, «إلى الصلاة» on the last wudu step, or «تم» on the last step. Both chevrons mirror with the layout direction.
 */
export function PrayerGuideNav({
  canPrevious,
  action,
  onPrevious,
  onNext,
  nextLabel,
  previousLabel,
  testID = 'prayer-guide-nav',
}: {
  canPrevious: boolean;
  action: PrayerGuideNextAction;
  onPrevious: () => void;
  onNext: () => void;
  /** Replaces the action's words; النوافل names the next prayer («صلاة الحاجة»). */
  nextLabel?: string;
  /** Replaces «الخطوة السابقة» for screen readers; النوافل are not steps. */
  previousLabel?: string;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const label = nextLabel ?? t(`prayerGuide.${action}`);

  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3], paddingHorizontal: theme.space[4] }} testID={testID}>
      <IconButton
        disabled={!canPrevious}
        icon={PREVIOUS}
        label={previousLabel ?? t('prayerGuide.previous')}
        mirrorInRtl
        onPress={onPrevious}
        testID={`${testID}-previous`}
        variant="raised"
      />
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        onPress={onNext}
        style={({ pressed }) => ({
          alignItems: 'center',
          backgroundColor: theme.colors.brandSurface,
          borderRadius: theme.radius.pill,
          flex: 1,
          flexDirection: 'row',
          gap: theme.space[2],
          height: 48,
          justifyContent: 'center',
          opacity: pressed ? theme.opacity.pressed : 1,
        })}
        testID={`${testID}-next`}
      >
        <UiText style={{ fontSize: 16 }} tone="onBrandSurface" variant="headline" weight={600}>
          {label}
        </UiText>
        {action === 'finish' ? null : (
          <Icon color={theme.colors.onBrandSurface} mirrorInRtl name={FORWARD} size={theme.size.iconMd} />
        )}
      </Pressable>
    </View>
  );
}
