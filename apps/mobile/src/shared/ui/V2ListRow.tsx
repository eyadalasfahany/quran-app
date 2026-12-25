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
const CHECK: IconName = { ios: 'checkmark', android: 'check' };

/**
 * One row of a Redesign v2 list group (ADR 0116): a 40 pt icon square (radius 12) in the tone's tile and ink, the title
 * (15 medium), an optional subtitle (11, muted), any trailing content and a chevron. At least 56 pt tall.
 * Without an icon the row starts at the title; `value` is a trailing headline (17 semibold) and `chevron={false}` drops the
 * chevron, for rows that open a screen but draw no icon (the «مصحفي» dashboard's other-activity list).
 */
export function V2ListRow({
  icon,
  leading,
  status,
  title,
  subtitle,
  tone,
  onPress,
  trailing,
  value,
  chevron = true,
  checked,
  testID,
}: {
  /** A symbol, or the frame's own drawn svg (drawn at the frame's 20 pt). Omit for a row with no icon square. */
  icon?: TileIcon;
  /** Drawn in place of the icon square (the quiz's right, wrong or new mark). */
  leading?: ReactNode;
  /** What `leading` shows, in words, spoken after the title. */
  status?: string;
  title: string;
  subtitle?: string;
  /** The trailing value (17 semibold), e.g. this period's total. */
  value?: string;
  /** The icon's tone. Only used with an icon. */
  tone?: V2Tone;
  onPress: () => void;
  trailing?: ReactNode;
  /** Default true. Drop it for rows that draw neither an icon nor a chevron. */
  chevron?: boolean;
  /** Set for a row that is one choice of several: it is a radio, and the chosen one ends with a check mark, not a chevron. */
  checked?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const locale = useLocale();
  const { colors } = theme;
  const { tile, ink } = v2ToneColors(colors, tone ?? 'neutral');
  const parts = [title, status, subtitle, value].filter((part): part is string => Boolean(part));

  return (
    <Pressable
      accessibilityLabel={parts.join(spokenComma(locale))}
      accessibilityRole={checked === undefined ? 'button' : 'radio'}
      accessibilityState={checked === undefined ? undefined : { checked }}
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
      {leading}
      {icon ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ alignItems: 'center', backgroundColor: tile, borderRadius: 12, height: 40, justifyContent: 'center', width: 40 }}
          testID={testID ? `${testID}-icon` : undefined}
        >
          {'xml' in icon ? <SvgXml color={ink} height={20} width={20} xml={icon.xml} /> : <Icon color={ink} name={icon} size={22} />}
        </View>
      ) : null}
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
      {value ? (
        <UiText variant="headline" weight={600}>
          {value}
        </UiText>
      ) : null}
      {trailing}
      {checked === true ? <Icon color={colors.brand} name={CHECK} size={18} testID={testID ? `${testID}-check` : undefined} /> : null}
      {chevron && checked === undefined ? <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={16} /> : null}
    </Pressable>
  );
}
