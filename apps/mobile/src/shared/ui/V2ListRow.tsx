import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';

import { Icon, type IconName } from './Icon';
import type { TileIcon } from './V2IconTile';
import { UiText } from './UiText';
import { spokenComma } from './v2-tone';
import { v2ToneColors, type V2Tone } from './v2-tone';

const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };

/**
 * One row of a Redesign v2 list group (ADR 0116): a 40 pt icon square (radius 12) in the tone's tile and ink, the title
 * (15 medium), an optional subtitle (11, muted), any trailing content and a chevron. At least 56 pt tall.
 */
export function V2ListRow({
  icon,
  title,
  subtitle,
  tone,
  onPress,
  trailing,
  testID,
}: {
  /** A symbol, or the frame's own drawn svg (drawn at the frame's 20 pt). */
  icon: TileIcon;
  title: string;
  subtitle?: string;
  tone: V2Tone;
  onPress: () => void;
  trailing?: ReactNode;
  testID?: string;
}) {
  const theme = useTheme();
  const locale = useLocale();
  const { colors } = theme;
  const { tile, ink } = v2ToneColors(colors, tone);

  return (
    <Pressable
      accessibilityLabel={subtitle ? `${title}${spokenComma(locale)}${subtitle}` : title}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        {
          alignItems: 'center',
          flexDirection: 'row',
          gap: theme.space[3],
          minHeight: 56,
          paddingHorizontal: theme.space[4],
          // Frame .v2-row: padding 14 16.
          paddingVertical: 14,
        },
        pressed ? { backgroundColor: colors.fillSecondary } : null,
      ]}
      testID={testID}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ alignItems: 'center', backgroundColor: tile, borderRadius: 12, height: 40, justifyContent: 'center', width: 40 }}
        testID={testID ? `${testID}-icon` : undefined}
      >
        {'xml' in icon ? <SvgXml color={ink} height={20} width={20} xml={icon.xml} /> : <Icon color={ink} name={icon} size={22} />}
      </View>
      <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
        <UiText variant="subhead" weight={500}>
          {title}
        </UiText>
        {subtitle ? (
          <UiText style={{ fontSize: 11, lineHeight: 16 }} tone="muted" variant="caption">
            {subtitle}
          </UiText>
        ) : null}
      </View>
      {trailing}
      <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={16} />
    </Pressable>
  );
}
