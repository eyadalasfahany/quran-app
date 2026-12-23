import { useEffect } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';
import { spokenComma } from '@/shared/ui/v2-tone';
import { useLocale } from '@/core/i18n';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };
const CROSS: IconName = { ios: 'xmark', android: 'close' };

/**
 * The verdict after an answer: a brand disc with a check when it is right, a danger disc with a cross when the run ended.
 * The title and line are announced to VoiceOver and TalkBack when the verdict appears.
 */
export function QuizVerdict({
  right,
  title,
  subtitle,
  testID,
}: {
  right: boolean;
  title: string;
  subtitle: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  const locale = useLocale();
  const spoken = `${title}${spokenComma(locale)}${subtitle}`;

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(spoken);
  }, [spoken]);

  return (
    <View accessibilityLabel={spoken} accessible={false} style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }} testID={testID}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          alignItems: 'center',
          backgroundColor: right ? colors.brand : colors.danger,
          borderRadius: 22,
          height: 44,
          justifyContent: 'center',
          width: 44,
        }}
      >
        <Icon color={colors.onBrand} name={right ? CHECK : CROSS} size={24} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <UiText accessibilityRole="header" variant="displayMd">
          {title}
        </UiText>
        <UiText tone="muted" variant="caption">
          {subtitle}
        </UiText>
      </View>
    </View>
  );
}
