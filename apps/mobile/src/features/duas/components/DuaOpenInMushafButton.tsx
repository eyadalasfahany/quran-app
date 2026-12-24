import { router, type Href } from 'expo-router';
import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

/**
 * «فتح في المصحف» under a Quranic dua's source line, as the frame draws it (frame «DuaQuranDetailV2», ADR 0149 part 3): a
 * brand text link, 44 pt tall, centred. Opens the Mushaf reader at `verseFrom` (ADR 0055 §2: navigation only, no audio).
 */
export function DuaOpenInMushafButton({
  surah,
  verseFrom,
  label,
  testID = 'dua-open-in-mushaf',
}: {
  surah: number;
  verseFrom: number;
  label: string;
  testID?: string;
}) {
  const theme = useTheme();
  const href = `/read/${surah}:${verseFrom}` as Href;

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="link"
      onPress={() => router.push(href)}
      style={({ pressed }) => ({
        alignItems: 'center',
        alignSelf: 'center',
        justifyContent: 'center',
        minHeight: theme.size.touchTarget,
        opacity: pressed ? theme.opacity.pressed : 1,
        paddingHorizontal: theme.space[4],
      })}
      testID={testID}
    >
      <UiText tone="brand" variant="subhead" weight={600}>
        {label}
      </UiText>
    </Pressable>
  );
}
