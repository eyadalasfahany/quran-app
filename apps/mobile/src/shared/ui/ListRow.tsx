import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';

import { Icon } from './Icon';
import { latinTextDirection } from './textStyles';
import { UiText, type TextTone } from './UiText';
import { useContrastColors } from './useContrastColors';

const CHEVRON = { ios: 'chevron.right', android: 'chevron_right' } as const;

export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  onPress,
  separator,
  titleVariant = 'body',
  titleTone = 'ink',
  chevron = true,
  density = 'default',
  subtitleDirection,
  titleAccessory,
  testID,
}: {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  separator?: 'line' | 'strong';
  /** `displaySm` sets the title in Amiri, as the surah index does. */
  titleVariant?: 'body' | 'displaySm';
  titleTone?: TextTone;
  /** Rows whose trailing content already reads as the destination (the index's page) drop the chevron. */
  chevron?: boolean;
  /**
   * `index`: the Surah index rows (screens/, #SurahIndex). At least 60 pt tall with no inset,
   * a 14 pt gap, the name in Amiri 19 and the meta line at 12 pt. `default` is every other list.
   */
  density?: 'default' | 'index';
  /** `ltr`: the subtitle is Latin text (a licence line) that keeps left-to-right reading and alignment in Arabic. */
  subtitleDirection?: 'ltr';
  /** A small control set right after the title text, on the title line (the tajweed legend's info button). */
  titleAccessory?: ReactNode;
  testID?: string;
}) {
  const theme = useTheme();
  const colors = useContrastColors();
  const index = density === 'index';
  const separatorStyle = separator
    ? {
        borderBottomColor: separator === 'strong' ? colors.lineStrong : colors.line,
        borderBottomWidth: theme.stroke.hairline,
      }
    : null;
  const subtitleStyle = subtitleDirection === 'ltr' ? latinTextDirection : undefined;
  const titleStyle =
    index && titleVariant === 'displaySm'
      ? { fontSize: theme.size.indexNameSize, lineHeight: theme.size.indexNameLineHeight }
      : undefined;

  const titleText = (
    <UiText style={titleStyle} tone={titleTone} variant={titleVariant}>
      {title}
    </UiText>
  );

  const content = (
    <>
      {leading}
      <View style={{ flex: 1, gap: index ? 0 : 2 }}>
        {titleAccessory === undefined ? (
          titleText
        ) : (
          <View style={{ alignItems: 'center', flexDirection: 'row' }}>
            {titleText}
            {titleAccessory}
          </View>
        )}
        {subtitle ? (
          index ? (
            <UiText style={subtitleStyle} tone="muted" variant="label" weight={400}>
              {subtitle}
            </UiText>
          ) : (
            <UiText style={subtitleStyle} tone="muted" variant="caption">
              {subtitle}
            </UiText>
          )
        ) : null}
      </View>
      {trailing}
      {onPress && chevron ? <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={16} testID="list-row-chevron" /> : null}
    </>
  );

  const row = index
    ? {
        alignItems: 'center',
        flexDirection: 'row',
        gap: theme.size.indexRowGap,
        minHeight: theme.size.indexRowMinHeight,
      } as const
    : ({
        alignItems: 'center',
        flexDirection: 'row',
        gap: theme.space[3],
        minHeight: 56,
        paddingHorizontal: theme.space[4],
        paddingVertical: theme.space[3],
      } as const);

  if (!onPress) {
    return (
      <View style={[row, separatorStyle]} testID={testID}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [row, separatorStyle, pressed ? { backgroundColor: theme.colors.fillSecondary } : null]}
      testID={testID}
    >
      {content}
    </Pressable>
  );
}
