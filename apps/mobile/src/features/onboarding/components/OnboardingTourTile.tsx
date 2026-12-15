import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, spokenComma, UiText, v2ToneColors, type IconName, type V2Tone } from '@/shared/ui';

const TILE = 40;

/**
 * One section row on the tour (screens/frames/redesign-v2/OnboardingV2Tour): a 40 pt tone square with the icon, the
 * section name and one muted line. Information only, not a button, so it is one list item with one label. `tone` picks
 * the square: green Quran and listening, gold worship, blue knowledge, rose calendar, neutral the rest (ADR 0116).
 */
export function OnboardingTourTile({
  icon,
  name,
  line,
  tone,
  testID,
}: {
  icon: IconName;
  name: string;
  line: string;
  tone: V2Tone;
  testID?: string;
}) {
  const theme = useTheme();
  const locale = useLocale();
  const { tile, ink } = v2ToneColors(theme.colors, tone);

  return (
    <View
      accessibilityLabel={`${name}${spokenComma(locale)}${line}`}
      accessible
      role="listitem"
      style={{
        alignItems: 'center',
        flexDirection: 'row',
        gap: theme.space[3],
        minHeight: 60,
        paddingHorizontal: theme.space[4],
        paddingVertical: theme.space[2],
      }}
      testID={testID}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ alignItems: 'center', backgroundColor: tile, borderRadius: 12, height: TILE, justifyContent: 'center', width: TILE }}
      >
        <Icon color={ink} name={icon} size={22} />
      </View>
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        <UiText variant="subhead" weight={500}>
          {name}
        </UiText>
        <UiText tone="muted" variant="caption">
          {line}
        </UiText>
      </View>
    </View>
  );
}
