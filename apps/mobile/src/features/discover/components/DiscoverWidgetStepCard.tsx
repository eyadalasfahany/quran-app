import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { formatNumber } from '@/core/i18n/numbers';
import { useTheme } from '@/core/theme';
import { UiText, V2Card } from '@/shared/ui';

const STEP_CIRCLE = 26;

/**
 * One platform's steps for the widget sheet (screens/frames/redesign-v2/DiscoverV2WidgetSheet): a plain card with the
 * platform as its title and each step under a numbered gold circle (tileGold and tileGoldInk).
 */
export function DiscoverWidgetStepCard({ title, steps, testID }: { title: string; steps: readonly string[]; testID?: string }) {
  const theme = useTheme();
  const locale = useLocale();
  const { colors } = theme;

  return (
    <V2Card style={{ gap: theme.space[2] }} testID={testID}>
      <UiText accessibilityRole="header" variant="subhead" weight={600}>
        {title}
      </UiText>
      {steps.map((step, index) => (
        <View key={index} style={{ alignItems: 'flex-start', flexDirection: 'row', gap: theme.space[2] }}>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{
              alignItems: 'center',
              backgroundColor: colors.tileGold,
              borderRadius: STEP_CIRCLE / 2,
              height: STEP_CIRCLE,
              justifyContent: 'center',
              width: STEP_CIRCLE,
            }}
            testID={testID ? `${testID}-number-${index + 1}` : undefined}
          >
            <UiText style={{ color: colors.tileGoldInk }} variant="caption" weight={600}>
              {formatNumber(index + 1, locale)}
            </UiText>
          </View>
          <UiText style={{ flex: 1, minWidth: 0 }} variant="subhead">
            {step}
          </UiText>
        </View>
      ))}
    </V2Card>
  );
}
