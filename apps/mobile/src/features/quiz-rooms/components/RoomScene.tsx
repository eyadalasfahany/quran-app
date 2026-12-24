import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useIsShortWindow, WIDE_COLUMN_MAX_WIDTH } from '@/core/layout';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { useTheme } from '@/core/theme';
import { IconButton } from '@/shared/ui/IconButton';
import { IndexHero } from '@/shared/ui/IndexHero';
import { SceneBand } from '@/shared/ui/SceneBand';
import { UiText } from '@/shared/ui/UiText';

import { RoomHelpButton } from './RoomHelpButton';

const CLOSE = { ios: 'xmark', android: 'close' } as const;
const BACK = { ios: 'chevron.left', android: 'chevron_left' } as const;
/** On the frame the arch's content is placed from the top of the window; IndexHero counts from its top row's end. */
const FRAME_TOP_ROW_END = 94;
/** The text column inside the arch, as the frames draw it. */
const ARCH_WIDTH = 240;

/**
 * The room's arch scene (the lobby's code, the countdown's number, the trophy, the closed room): the calm arch and hills of
 * `IndexHero`, a close (or back) button at the start and «؟» at the end of the top row, then `art` (the trophy, the door), an
 * eyebrow, the title (a string in Amiri, or the code and the number as they are drawn), up to two muted lines and an action.
 * A short window (a phone on its side) has no room for the arch, so the same content stands over the hills band.
 */
export function RoomScene({
  closeLabel,
  leading = 'close',
  onClose,
  onHelp,
  eyebrow,
  eyebrowSize = 13,
  title,
  titleSize = 32,
  note,
  detail,
  art,
  action,
  top = 176,
  gap = 6,
  testID = 'room-scene',
}: {
  closeLabel: string;
  leading?: 'close' | 'back';
  onClose: () => void;
  /** Left out where the room has no help (the closed notice). */
  onHelp?: () => void;
  eyebrow?: string;
  eyebrowSize?: number;
  title: ReactNode;
  titleSize?: number;
  note?: string;
  /** A second muted line under the note. */
  detail?: string;
  art?: ReactNode;
  action?: ReactNode;
  /** Where the content starts, from the top of the 844 pt frame. */
  top?: number;
  gap?: number;
  testID?: string;
}) {
  const { colors } = useTheme();
  const insets = useScreenInsets();
  const short = useIsShortWindow();
  const leadingButton = (
    <IconButton
      icon={leading === 'back' ? BACK : CLOSE}
      label={closeLabel}
      mirrorInRtl={leading === 'back'}
      onPress={onClose}
      testID={`${testID}-close`}
      variant="raised"
    />
  );
  const help = onHelp ? <RoomHelpButton onPress={onHelp} testID={`${testID}-help`} /> : undefined;
  const line = (text: string) => (
    <UiText align="center" style={{ color: colors.inkMuted, fontSize: 13 }} variant="caption">
      {text}
    </UiText>
  );
  const content = (
    <View style={{ alignItems: 'center', gap, width: ARCH_WIDTH }}>
      {eyebrow ? (
        <UiText align="center" style={{ color: colors.goldInk, fontSize: eyebrowSize }} variant="caption" weight={500}>
          {eyebrow}
        </UiText>
      ) : null}
      {art}
      {typeof title === 'string' ? (
        <UiText
          accessibilityRole="header"
          adjustsFontSizeToFit
          align="center"
          minimumFontScale={0.6}
          numberOfLines={2}
          style={{ fontSize: titleSize, lineHeight: titleSize * 1.5 }}
          variant="displayMd"
        >
          {title}
        </UiText>
      ) : (
        title
      )}
      {note ? line(note) : null}
      {detail ? line(detail) : null}
      {action ? <View style={{ marginTop: 14 }}>{action}</View> : null}
    </View>
  );

  if (short) {
    return (
      <View style={{ paddingBottom: 16, paddingEnd: insets.end, paddingStart: insets.start, paddingTop: insets.top + 8 }} testID={testID}>
        <SceneBand testID={`${testID}-band`} />
        <View style={{ alignSelf: 'center', flexDirection: 'row', maxWidth: WIDE_COLUMN_MAX_WIDTH, paddingHorizontal: 20, width: '100%' }}>
          <View style={{ width: 44 }}>{leadingButton}</View>
          <View style={{ alignItems: 'center', flex: 1, paddingTop: 8 }}>{content}</View>
          <View style={{ width: 44 }}>{help}</View>
        </View>
      </View>
    );
  }

  return (
    <IndexHero
      archTop={top - FRAME_TOP_ROW_END}
      contentHalfHeight={90}
      lastRead={content}
      leading={leadingButton}
      rowMaxWidth={WIDE_COLUMN_MAX_WIDTH}
      testID={testID}
      trailing={help}
    />
  );
}
