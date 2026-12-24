import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { Icon, type IconName } from './Icon';
import { UiText } from './UiText';
import { V2ProgressBar } from './V2ProgressBar';
import { V2PillButton } from './V2PillButton';

const PROGRESS_WIDTH = 130;
const DONE_DISC = 44;
const CHECK: IconName = { ios: 'checkmark', android: 'check' };

/**
 * The centred block inside an index arch (frame «IndexV2»): an optional cover, a caption (the eyebrow), the title in
 * Amiri, short notes, a thin gold progress bar and one action pill. `done` draws a gold check above the title.
 * `titleIsHeader` marks the title as a screen heading.
 */
export function ArchPanel({
  cover,
  eyebrow,
  title,
  titleSize = 50,
  titleLines = 1,
  titleIsHeader = false,
  notes,
  progress,
  done = false,
  action,
  testID = 'arch-panel',
}: {
  cover?: ReactNode;
  eyebrow?: string;
  title: string;
  titleSize?: number;
  /** Lines the title may take; the title shrinks to fit before it wraps past this. */
  titleLines?: number;
  titleIsHeader?: boolean;
  /** One line of text each, under the title. */
  notes?: string[];
  /** 0 to 1; the thin gold bar under the notes. */
  progress?: number;
  done?: boolean;
  action?: { label: string; onPress: () => void; accessibilityLabel?: string };
  testID?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;

  return (
    <View style={{ alignItems: 'center', gap: 6, width: 240 }} testID={testID}>
      {cover}
      {eyebrow ? (
        <UiText style={{ color: colors.goldInk }} variant="caption" weight={500}>
          {eyebrow}
        </UiText>
      ) : null}
      {done ? (
        <View
          style={{
            alignItems: 'center',
            borderColor: colors.gold,
            borderRadius: DONE_DISC / 2,
            borderWidth: theme.stroke.hairline,
            height: DONE_DISC,
            justifyContent: 'center',
            width: DONE_DISC,
          }}
          testID={`${testID}-done`}
        >
          <Icon color={colors.goldInk} name={CHECK} size={20} />
        </View>
      ) : null}
      <UiText
        accessibilityRole={titleIsHeader ? 'header' : undefined}
        adjustsFontSizeToFit
        align="center"
        minimumFontScale={0.6}
        numberOfLines={titleLines}
        style={{ fontSize: titleSize, lineHeight: Math.round(titleSize * 1.4) }}
        variant="displaySm"
      >
        {title}
      </UiText>
      {notes?.map((note, index) => (
        <UiText key={index} numberOfLines={1} style={{ color: colors.inkMuted, fontSize: 13 }} variant="caption">
          {note}
        </UiText>
      ))}
      {progress !== undefined ? (
        <View style={{ marginBottom: 10, marginTop: 4, width: PROGRESS_WIDTH }}>
          <V2ProgressBar height={3} progress={progress} testID={`${testID}-progress`} />
        </View>
      ) : null}
      {action ? (
        // The pill sets alignSelf flex-start; its own row keeps it centred under the arch.
        <View style={progress === undefined ? { marginTop: 10 } : null}>
          <V2PillButton
            accessibilityLabel={action.accessibilityLabel}
            label={action.label}
            onPress={action.onPress}
            tone={theme.name === 'dark' ? 'gold' : 'brand'}
            testID={`${testID}-continue`}
          />
        </View>
      ) : null}
    </View>
  );
}
