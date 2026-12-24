import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import type { ViewMode } from '@/core/storage/view-mode';
import { useTheme } from '@/core/theme';

import { ArchNumberBadge } from './ArchNumberBadge';
import { UiText } from './UiText';
import { V2Card } from './V2Card';

/**
 * One item in an arch-tile list (the Azkar, Duas and Hadith lists). The tap target is the body, a Pressable with the
 * label; `action` (a download pill, a control) is a sibling after it, never inside it, so VoiceOver reaches both.
 * `grid` is a centred tile with the badge at the top start; `list` is a row. `footer` is non-interactive (a progress
 * bar). `dimmed` fades the body only, for an item that is not available yet.
 */
export function ArchTile({
  mode,
  number,
  label,
  badge,
  title,
  titleSize,
  meta,
  cover,
  footer,
  action,
  accessibilityLabel,
  onPress,
  dimmed = false,
  testID = 'arch-tile',
}: {
  mode: ViewMode;
  number?: number;
  label?: string;
  /** Replaces the number badge (a custom badge, such as a check). */
  badge?: ReactNode;
  title: string;
  titleSize?: number;
  meta?: string;
  cover?: ReactNode;
  footer?: ReactNode;
  action?: ReactNode;
  accessibilityLabel: string;
  onPress: () => void;
  dimmed?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const grid = mode === 'grid';
  const size = titleSize ?? (grid ? 24 : 20);
  const badgeNode = badge ?? (
    <ArchNumberBadge label={label} number={number} testID={testID ? `${testID}-number` : undefined} />
  );

  const titleNode = (
    <UiText align={grid ? 'center' : undefined} style={{ fontSize: size, lineHeight: Math.round(size * 1.6) }} variant="displaySm">
      {title}
    </UiText>
  );
  const metaNode = meta ? (
    <UiText align={grid ? 'center' : undefined} style={{ color: colors.inkMuted, fontSize: 12 }} variant="caption">
      {meta}
    </UiText>
  ) : null;

  const body = grid ? (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        {
          alignItems: 'center',
          flex: 1,
          gap: 4,
          // The action under the body brings its own room.
          paddingBottom: action ? 8 : 18,
          paddingHorizontal: 14,
          paddingTop: cover ? 18 : 12,
        },
        dimmed ? { opacity: 0.5 } : null,
        pressed ? { opacity: theme.opacity.pressed } : null,
      ]}
      testID={`${testID}-body`}
    >
      {cover ? (
        <>
          <View style={{ position: 'absolute', start: 8, top: 10, transform: [{ scale: 0.84 }] }}>{badgeNode}</View>
          <View style={{ alignItems: 'center' }}>{cover}</View>
        </>
      ) : (
        <View style={{ alignSelf: 'flex-start' }}>{badgeNode}</View>
      )}
      {titleNode}
      {metaNode}
      {footer ? <View style={{ alignSelf: 'stretch', marginTop: 8 }}>{footer}</View> : null}
    </Pressable>
  ) : (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        {
          alignItems: 'center',
          flex: 1,
          flexDirection: 'row',
          gap: 14,
          minWidth: 0,
          paddingHorizontal: 16,
          paddingVertical: 12,
        },
        dimmed ? { opacity: 0.5 } : null,
        pressed ? { opacity: theme.opacity.pressed } : null,
      ]}
      testID={`${testID}-body`}
    >
      {badgeNode}
      {cover}
      <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
        {titleNode}
        {metaNode}
        {footer ? <View style={{ marginTop: 8 }}>{footer}</View> : null}
      </View>
    </Pressable>
  );

  return (
    <V2Card style={{ flex: grid ? 1 : undefined, flexDirection: grid ? 'column' : 'row', padding: 0, alignItems: grid ? undefined : 'center' }} testID={testID}>
      {body}
      {action ? <View style={grid ? { alignItems: 'center', marginBottom: 14 } : { marginEnd: 14 }}>{action}</View> : null}
    </V2Card>
  );
}
