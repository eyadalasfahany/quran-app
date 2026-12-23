import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';
import { useContrastColors } from '@/shared/ui/useContrastColors';

/** The row's icon circle and glyph (screens/, WhatsNew). */
export const ITEM_ICON_CIRCLE = 36;
const ITEM_ICON_GLYPH = 20;
/** The row's vertical padding (screens/, WhatsNew); with the 36 circle it clears the 44 pt touch target. */
const ITEM_PADDING_Y = 10;
const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };

/**
 * One item of a «What's new» release note (ADR 0103, Revision 1): the feature's icon in a `brandSurface` circle, its
 * bold title and one muted line. With `onPress` the row is a button that opens the feature and ends in a chevron that
 * points along the reading direction; without it the row is plain text.
 */
export function WhatsNewItemRow({
  title,
  body,
  icon,
  onPress,
  separator = false,
  testID = 'whats-new-item',
}: {
  title: string;
  body: string;
  icon: IconName;
  onPress?: () => void;
  /** A hairline under the row; every row but the last has one. */
  separator?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const colors = useContrastColors();
  const row = {
    alignItems: 'center',
    borderBottomColor: colors.cardStroke,
    borderBottomWidth: separator ? theme.stroke.hairline : 0,
    flexDirection: 'row',
    gap: theme.space[3],
    minHeight: theme.size.touchTarget,
    paddingVertical: ITEM_PADDING_Y,
  } as const;

  const content = (
    <>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          alignItems: 'center',
          backgroundColor: colors.brandSurface,
          borderRadius: theme.radius.pill,
          height: ITEM_ICON_CIRCLE,
          justifyContent: 'center',
          width: ITEM_ICON_CIRCLE,
        }}
        testID={`${testID}-icon`}
      >
        <Icon color={colors.onBrandSurface} name={icon} size={ITEM_ICON_GLYPH} />
      </View>
      <View style={{ flex: 1 }}>
        <UiText variant="headline">{title}</UiText>
        <UiText numberOfLines={2} testID={`${testID}-body`} tone="muted" variant="subhead">
          {body}
        </UiText>
      </View>
      {onPress ? (
        <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={16} testID={`${testID}-chevron`} />
      ) : null}
    </>
  );

  if (!onPress) {
    return (
      <View accessible accessibilityLabel={`${title}, ${body}`} style={row} testID={testID}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityLabel={`${title}, ${body}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [row, { opacity: pressed ? theme.opacity.pressed : 1 }]}
      testID={testID}
    >
      {content}
    </Pressable>
  );
}
