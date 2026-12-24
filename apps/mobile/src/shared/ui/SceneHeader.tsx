import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { IconButton } from './IconButton';
import { UiText } from './UiText';
import { V2ProgressBar } from './V2ProgressBar';

const BACK = { ios: 'chevron.left', android: 'chevron_left' } as const;
const CLOSE = { ios: 'xmark', android: 'close' } as const;
const TITLE_SIZE = 20;

/**
 * The header of an inner Azkar, Duas or Hadith page, drawn over `SceneBand` (frames «AzkarCategoryV2», «AzkarReaderV2»,
 * «HadithReaderV2»; ADR 0149): back (or close) at the start, the title in Amiri over a muted line, the page's own
 * buttons at the end, and an optional gold progress bar below. `centered` keeps the title in the middle of the page, as
 * the readers draw it. The title wraps to two lines rather than being cut at one.
 */
export function SceneHeader({
  title,
  titleLines = 2,
  titleSize = TITLE_SIZE,
  subtitle,
  leading = 'back',
  leadingLabel,
  leadingTestID,
  onLeading,
  trailing,
  centered = false,
  progress,
  testID = 'scene-header',
}: {
  /** Left out by a page with no title of its own (search, a missing page). */
  title?: string;
  /** The most lines the title takes; 0 is no limit (a long chapter title that scrolls with its list). */
  titleLines?: number;
  /** The title's size: 20, or 24 on the quiz room frames. */
  titleSize?: number;
  subtitle?: string;
  leading?: 'back' | 'close';
  /** What the leading button says to a screen reader. */
  leadingLabel: string;
  leadingTestID?: string;
  onLeading: () => void;
  trailing?: ReactNode;
  centered?: boolean;
  /** 0 to 1; draws the bar. */
  progress?: number;
  testID?: string;
}) {
  const theme = useTheme();
  const align = centered ? 'center' : undefined;

  return (
    <View style={{ gap: theme.space[3], paddingTop: theme.space[2] }} testID={testID}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }}>
        <IconButton
          icon={leading === 'close' ? CLOSE : BACK}
          label={leadingLabel}
          mirrorInRtl={leading === 'back'}
          onPress={onLeading}
          testID={leadingTestID ?? `${testID}-${leading}`}
          variant="raised"
        />
        <View style={{ flex: 1, minWidth: 0 }}>
          {title === undefined ? null : (
            <UiText
              accessibilityRole="header"
              align={align}
              fullMarks
              numberOfLines={titleLines === 0 ? undefined : titleLines}
              style={{ fontSize: titleSize, lineHeight: titleSize * 1.5 }}
              testID={`${testID}-title`}
              variant="displaySm"
            >
              {title}
            </UiText>
          )}
          {subtitle ? (
            <UiText align={align} numberOfLines={1} style={{ fontSize: 12 }} testID={`${testID}-subtitle`} tone="muted" variant="caption">
              {subtitle}
            </UiText>
          ) : null}
        </View>
        {trailing ? (
          <View style={{ flexDirection: 'row', gap: theme.space[2] }}>{trailing}</View>
        ) : centered ? (
          // As wide as the leading button, so the title is in the middle of the page.
          <View style={{ width: theme.size.touchTarget }} />
        ) : null}
      </View>
      {progress === undefined ? null : <V2ProgressBar accessible height={3} progress={progress} testID={`${testID}-progress`} />}
    </View>
  );
}
