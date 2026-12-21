import { View } from 'react-native';

import { UiText, useContrastColors } from '@/shared/ui';

// The frame's section header (screens/, #RecitersByRiwayah): the riwayah name at the start, the count at the end.
// Its offsets are the frame's; they are not design tokens.
const HEADER_INSET = 6;
const HEADER_PADDING_TOP = 10;

// The `h2` of one riwayah group. `color` is the muted ink: the player sheet passes its own palette.
export function ReciterGroupHeader({
  title,
  countLabel,
  color,
  testID,
}: {
  title: string;
  countLabel: string;
  color?: string;
  testID?: string;
}) {
  const colors = useContrastColors();
  const ink = color ?? colors.inkMuted;

  return (
    <View
      accessibilityLabel={`${title}، ${countLabel}`}
      accessibilityRole="header"
      accessible
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginHorizontal: HEADER_INSET,
        paddingTop: HEADER_PADDING_TOP,
      }}
      testID={testID}
    >
      <UiText style={{ color: ink }} variant="caption" weight={600}>
        {title}
      </UiText>
      <UiText style={{ color: ink }} variant="caption" weight={600}>
        {countLabel}
      </UiText>
    </View>
  );
}
