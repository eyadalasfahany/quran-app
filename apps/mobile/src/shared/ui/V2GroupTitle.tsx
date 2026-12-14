import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { UiText } from './UiText';
import { v2ToneColors, type V2Tone } from './v2-tone';

/**
 * The Redesign v2 group title (ADR 0116): a 6 pt dot and the title (15 semibold), both in the tone's ink. Dark uses the
 * dark tile inks, because the tokens are per theme. The title is a header for VoiceOver and TalkBack.
 */
export function V2GroupTitle({ title, tone, testID }: { title: string; tone: V2Tone; testID?: string }) {
  const theme = useTheme();
  const { ink } = v2ToneColors(theme.colors, tone);

  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }} testID={testID}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ backgroundColor: ink, borderRadius: 3, height: 6, width: 6 }}
      />
      <UiText accessibilityRole="header" style={{ color: ink }} variant="subhead" weight={600}>
        {title}
      </UiText>
    </View>
  );
}
