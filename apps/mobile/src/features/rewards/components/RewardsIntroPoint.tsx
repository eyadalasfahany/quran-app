import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';
import { spokenComma, v2ToneColors, type V2Tone } from '@/shared/ui/v2-tone';

const TILE = 40;
const ICON = 20;

/**
 * One point of the intro (screens/frames/rewards, RewardsIntro `.v2-row`): a tinted tile with its drawn icon, a bold line
 * and one muted line under it. The row is one label for a screen reader.
 */
export function RewardsIntroPoint({ tone, icon, title, body, testID }: { tone: V2Tone; icon: string; title: string; body: string; testID?: string }) {
  const theme = useTheme();
  const locale = useLocale();
  const { tile, ink } = v2ToneColors(theme.colors, tone);

  return (
    <View
      accessible
      accessibilityLabel={`${title}${spokenComma(locale)}${body}`}
      accessibilityRole="text"
      style={{ alignItems: 'center', flexDirection: 'row', gap: 12, minHeight: 60, paddingHorizontal: 16, paddingVertical: 10 }}
      testID={testID}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ alignItems: 'center', backgroundColor: tile, borderRadius: 12, height: TILE, justifyContent: 'center', width: TILE }}
        testID={testID ? `${testID}-tile` : undefined}
      >
        <SvgXml color={ink} height={ICON} width={ICON} xml={icon} />
      </View>
      <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
        <UiText style={{ fontSize: 15 }} variant="headline" weight={500}>
          {title}
        </UiText>
        <UiText style={{ fontSize: 13, lineHeight: 19 }} tone="muted" variant="caption">
          {body}
        </UiText>
      </View>
    </View>
  );
}
