import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, V2Card } from '@/shared/ui';

import { SurahNumberBadge } from './SurahNumberBadge';

/**
 * One row of the Mushaf index v2 (frame «IndexV2»): the gold number badge at the start, the title (Amiri 23) over its
 * meta line, and the trailing note (the surah's first page). Used for surahs and ajza.
 */
export function IndexCard({
  number,
  title,
  meta,
  trailing,
  trailingAccessory,
  accessibilityLabel,
  onPress,
  testID,
}: {
  number: number;
  title: string;
  meta?: string;
  trailing?: string;
  /** A control at the end of the row (the 99 Names bookmark), drawn after the trailing note. */
  trailingAccessory?: ReactNode;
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
      <SurahNumberBadge number={number} testID={testID ? `${testID}-number` : undefined} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <UiText numberOfLines={1} style={{ fontSize: 23, lineHeight: 40 }} variant="displaySm">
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
    </V2Card>
  );
}
