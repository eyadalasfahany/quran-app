import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';
import { spokenComma, v2ToneColors, type V2Tone } from '@/shared/ui/v2-tone';

/** The icon square is 40 pt with radius 12 and a 22 pt glyph, as V2ListRow draws it (screens/frames/redesign-v2). */
const SQUARE = 40;
const SQUARE_RADIUS = 12;
const GLYPH = 22;

/**
 * One row of a tab's intro sheet (ADR 0119 §2, ADR 0116): a 40 pt icon square in the row's tone, a short title and one
 * muted line, laid out as V2ListRow without the press or the chevron. Information only, so it is one text element whose
 * label joins the title and the line with the locale's comma. Its strings arrive translated.
 */
export function TabIntroRow({
  icon,
  tone,
  title,
  line,
  testID,
}: {
  icon: IconName;
  tone: V2Tone;
  title: string;
  line: string;
  testID?: string;
}) {
  const theme = useTheme();
  const locale = useLocale();
  const { tile, ink } = v2ToneColors(theme.colors, tone);

  return (
    <View
      accessible
      accessibilityLabel={`${title}${spokenComma(locale)}${line}`}
      accessibilityRole="text"
      style={{
        alignItems: 'center',
        flexDirection: 'row',
        gap: theme.space[3],
        minHeight: 60,
        paddingHorizontal: theme.space[4],
        paddingVertical: 10,
      }}
      testID={testID}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          alignItems: 'center',
          backgroundColor: tile,
          borderRadius: SQUARE_RADIUS,
          height: SQUARE,
          justifyContent: 'center',
          width: SQUARE,
        }}
        testID={testID ? `${testID}-icon` : undefined}
      >
        <Icon color={ink} name={icon} size={GLYPH} />
      </View>
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        <UiText variant="subhead" weight={500}>
          {title}
        </UiText>
        <UiText tone="muted" variant="caption">
          {line}
        </UiText>
      </View>
    </View>
  );
}

