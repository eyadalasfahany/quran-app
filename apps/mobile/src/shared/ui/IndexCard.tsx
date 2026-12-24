import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { ArchNumberBadge } from './ArchNumberBadge';
import { Icon, type IconName } from './Icon';
import { UiText } from './UiText';
import { V2Card } from './V2Card';

const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };

/**
 * One row of the Mushaf index v2 (frame «IndexV2»): the gold number badge at the start, the title (Amiri 23 by default)
 * over its meta line, and the trailing note (the surah's first page). Used for surahs, ajza and the Names. `label`
 * replaces the number in the badge. `titleLines` caps the title's lines (0 = no limit). `chevron` adds the mirrored
 * chevron of a list row.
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
  accessibilityLabel: string;
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();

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
        paddingTop: 10,
      }}
      testID={testID}
    >
      <ArchNumberBadge label={label} number={number} testID={testID ? `${testID}-number` : undefined} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <UiText
          fullMarks
          numberOfLines={titleLines === 0 ? undefined : titleLines}
          style={{ fontSize: titleSize, lineHeight: Math.round(titleSize * 1.74) }}
          variant="displaySm"
        >
          {title}
        </UiText>
        {meta ? (
          <UiText numberOfLines={1} style={{ color: theme.colors.inkMuted, fontSize: 11 }} variant="caption">
            {meta}
          </UiText>
        ) : null}
      </View>
      {trailing ? (
        <UiText style={{ color: theme.colors.inkMuted, fontSize: 12 }} variant="caption">
          {trailing}
        </UiText>
      ) : null}
      {trailingAccessory}
      {chevron ? <Icon color={theme.colors.inkMuted} mirrorInRtl name={CHEVRON} size={16} testID={testID ? `${testID}-chevron` : undefined} /> : null}
    </V2Card>
  );
}
