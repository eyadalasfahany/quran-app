import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/core/theme';
import { BackButton, UiText } from '@/shared/ui';
import { HomeArt } from '@/features/home/components/HomeArt';

import { indexCalmScene, indexCalmSceneDark } from '../art/index-v2-art';

/** The scene's height on the 390 pt frame; it scales with the window width. */
const SCENE_HEIGHT = 480;
const FRAME_WIDTH = 390;
/** The content below starts 32 pt before the scene ends, over its last hill (frame: scene 480, content top 448). */
export const INDEX_HERO_OVERLAP = 32;

/**
 * The top of the Mushaf index v2 (frame «IndexV2»): the calm arch-and-hills scene running under the status bar,
 * «الفهرس» and the surah count, and the last-read block centred in the arch.
 */
export function IndexHero({
  lastRead,
  title,
  caption,
  onBack,
  archTop = 67,
  testID = 'index-hero',
}: {
  lastRead?: ReactNode;
  /** Top-row title; the index passes «الفهرس». Screens that title the arch instead leave it out (99 Names). */
  title?: string;
  caption?: string;
  /** Draws the back button at the start of the top row, for pushed screens. */
  onBack?: () => void;
  /** Gap from the top row to the arch content. */
  archTop?: number;
  testID?: string;
}) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const sceneHeight = Math.round((SCENE_HEIGHT * Math.max(width, FRAME_WIDTH)) / FRAME_WIDTH);

  return (
    <View style={{ height: sceneHeight - INDEX_HERO_OVERLAP }} testID={testID}>
      <HomeArt height={sceneHeight} preserveAspectRatio="xMidYMax slice" style={{ left: 0, position: 'absolute', right: 0, top: 0 }} width="100%" xml={theme.name === 'dark' ? indexCalmSceneDark : indexCalmScene} />
      <View
        style={{
          alignItems: 'center',
          flexDirection: 'row',
          justifyContent: 'space-between',
          paddingHorizontal: 20,
          paddingTop: top + 3,
        }}
      >
        {onBack ? <BackButton onPress={onBack} testID={`${testID}-back`} /> : null}
        {title ? (
          <UiText accessibilityRole="header" style={{ fontSize: 28, lineHeight: 49 }} variant="displaySm">
            {title}
          </UiText>
        ) : null}
        {caption ? (
          <UiText style={{ color: theme.colors.inkMuted }} variant="caption">
            {caption}
          </UiText>
        ) : null}
      </View>
      {lastRead ? <View style={{ alignItems: 'center', marginTop: archTop }}>{lastRead}</View> : null}
    </View>
  );
}
