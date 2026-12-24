import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { withAlpha } from '@/core/theme/with-alpha';

import { ArchNumberBadge } from './ArchNumberBadge';
import { Icon, type IconName } from './Icon';
import { UiText } from './UiText';
import { V2Card } from './V2Card';

const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };

/**
 * One row of the Mushaf index v2 (frame «IndexV2»): the gold number badge at the start, the title (Amiri 23 by default)
 * over its meta line, and the trailing note (the surah's first page). Used for surahs, ajza and the Names. `label`
 * replaces the number in the badge. `titleLines` caps the title's lines (0 = no limit). `chevron` adds the mirrored
 * chevron of a list row. `leading` takes the badge's place (an icon tile), or `null` for none. `tone="brand"` is the
 * green card («أدعيتي»).
 */
export function IndexCard({
  number,
  label,
  title,
  titleLines = 1,
  titleSize = 23,
  meta,
  trailing,
  trailingAccessory,
  chevron = false,
  leading,
  metaSize = 11,
  tone = 'plain',
  accessibilityLabel,
  onPress,
  testID,
}: {
  number?: number;
  /** Drawn in the badge instead of the number (a hadith number such as «12a»). */
  label?: string;
  title: string;
  /** Lines the title may take; 0 lifts the limit. */
  titleLines?: number;
  titleSize?: number;
  meta?: string;
  trailing?: string;
  /** A control at the end of the row (the 99 Names bookmark), drawn after the trailing note. */
  trailingAccessory?: ReactNode;
  chevron?: boolean;
  leading?: ReactNode;
  metaSize?: number;
  tone?: 'plain' | 'brand';
  accessibilityLabel: string;
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const brand = tone === 'brand';
  const muted = brand ? withAlpha(colors.heroInk, 0.85) : colors.inkMuted;

  return (
    <V2Card
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={{
        alignItems: 'center',
        flexDirection: 'row',
        gap: 14,
        paddingBottom: 12,
        paddingEnd: 18,
        paddingStart: 14,
        minHeight: theme.size.touchTarget,
        paddingTop: 10,
        ...(brand
          ? { backgroundImage: `linear-gradient(143deg, ${colors.iconTileStart} 0%, ${colors.iconTileEnd} 71%)`, borderColor: 'transparent' }
          : null),
      }}
      testID={testID}
    >
      {leading === undefined ? (
        <ArchNumberBadge label={label} number={number} testID={testID ? `${testID}-number` : undefined} />
      ) : (
        leading
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <UiText
          fullMarks
          numberOfLines={titleLines === 0 ? undefined : titleLines}
          style={[{ fontSize: titleSize, lineHeight: Math.round(titleSize * 1.74) }, brand ? { color: colors.heroInk } : null]}
          variant="displaySm"
        >
          {title}
        </UiText>
        {meta ? (
          <UiText numberOfLines={1} style={{ color: muted, fontSize: metaSize }} variant="caption">
            {meta}
          </UiText>
        ) : null}
      </View>
      {trailing ? (
        <UiText style={{ color: muted, fontSize: 12 }} variant="caption">
          {trailing}
        </UiText>
      ) : null}
      {trailingAccessory}
      {chevron ? <Icon color={brand ? colors.heroInk : colors.inkMuted} mirrorInRtl name={CHEVRON} size={16} testID={testID ? `${testID}-chevron` : undefined} /> : null}
    </V2Card>
  );
}
