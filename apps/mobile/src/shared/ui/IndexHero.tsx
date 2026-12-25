import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CONTENT_COLUMN_MAX_WIDTH } from '@/core/layout/ContentColumn';
import { useSideClear } from '@/core/layout/useSideClear';
import { useTheme } from '@/core/theme';

import { BackButton } from './BackButton';
import { HomeArt } from './HomeArt';
import { UiText } from './UiText';
import { indexCalmScene, indexCalmSceneDark } from './art/index-v2-art';

/** The scene's height on the 390 pt frame; it scales with the window width, up to MAX_WINDOW_SHARE of its height. */
const SCENE_HEIGHT = 480;
const FRAME_WIDTH = 390;
const MAX_WINDOW_SHARE = 0.6;

// The arch outlines start at these points in both scenes (light and dark).
const ARCH_PATH = /<path [^>]*?\bd="M(?:64|46|26) 430V[^>]*\/>\n?/g;
const NON_ARCH_PATH = /<path [^>]*?\bd="(?!M(?:64|46|26) 430V)[^"]*"[^>]*\/>\n?/g;

/**
 * Splits the scene into its sky and hills (stretched to any window) and its arch (kept at the frame's shape, centred),
 * so a wide window gets the full-bleed scene without a cropped or widened arch. The source art is not changed.
 */
export function splitIndexScene(xml: string): { arch: string; backdrop: string } {
  return { arch: xml.replace(NON_ARCH_PATH, ''), backdrop: xml.replace(ARCH_PATH, '') };
}

/** Scene height: the frame's 480 scaled to the width, capped so the list still shows on wide or landscape windows. */
export function indexSceneHeight(width: number, height: number): number {
  const scaled = (SCENE_HEIGHT * Math.max(width, FRAME_WIDTH)) / FRAME_WIDTH;
  return Math.round(Math.min(scaled, Math.max(SCENE_HEIGHT, height * MAX_WINDOW_SHARE)));
}

const lightScene = splitIndexScene(indexCalmScene);
const darkScene = splitIndexScene(indexCalmSceneDark);
/** On the frame: the status bar's height, and the top row's (its 3 pt gap and 49 pt line). */
const FRAME_STATUS_BAR = 47;
const TOP_ROW = 52;
/** Half the height of the text block in the arch (the frame's default; a taller block passes its own). */
const ARCH_CONTENT_HALF = 100;

/**
 * How much lower than on the frame the text starts, so it stays in the middle of an arch that is drawn larger (an iPad).
 * The arch grows with the scene from the top of the window; the text keeps its size.
 */
export function archContentShift(
  sceneHeight: number,
  archTop: number,
  statusBar: number,
  contentHalfHeight: number = ARCH_CONTENT_HALF,
): number {
  const scale = sceneHeight / SCENE_HEIGHT;
  const frameMiddle = FRAME_STATUS_BAR + TOP_ROW + archTop + contentHalfHeight;
  return Math.round((scale - 1) * frameMiddle + Math.max(0, FRAME_STATUS_BAR - statusBar));
}

/** The content below starts 32 pt before the scene ends, over its last hill (frame: scene 480, content top 448). */
export const INDEX_HERO_OVERLAP = 32;

/**
 * The top of the Mushaf index v2 (frame «IndexV2»): the calm arch-and-hills scene running under the status bar,
 * «الفهرس» and the surah count, and the last-read block centred in the arch. The scene runs full-bleed and the text clears
 * the tab rail and a landscape notch itself, so its `Screen` takes `railInset={false} sideInsets={false}`.
 */
export function IndexHero({
  lastRead,
  title,
  caption,
  trailing,
  onBack,
  leading,
  archTop = 67,
  contentHalfHeight = ARCH_CONTENT_HALF,
  rowMaxWidth = CONTENT_COLUMN_MAX_WIDTH,
  testID = 'index-hero',
}: {
  lastRead?: ReactNode;
  /** Top-row title; the index passes «الفهرس». Screens that title the arch instead leave it out (99 Names). */
  title?: string;
  caption?: string;
  /** Controls at the end of the top row. With a title, the title takes the free space and stays on one line. */
  trailing?: ReactNode;
  /** Draws the back button at the start of the top row, for pushed screens. */
  onBack?: () => void;
  /** A control of the page's own at the start of the top row, in place of the back button (the room's close). */
  leading?: ReactNode;
  /** Gap from the top row to the arch content, on the phone frame. */
  archTop?: number;
  /** Half the height of the arch content; a taller block than the frame's passes its own. */
  contentHalfHeight?: number;
  /** The top row's widest, the same as the column under it, so their edges line up on an iPad. */
  rowMaxWidth?: number;
  testID?: string;
}) {
  const theme = useTheme();
  const { height, width } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const sideClear = useSideClear();
  const sceneHeight = indexSceneHeight(width, height);
  const scene = theme.name === 'dark' ? darkScene : lightScene;
  const art = { end: 0, position: 'absolute', start: 0, top: 0 } as const;
  const beside = Boolean(title && trailing);
  const hasLeading = Boolean(onBack || leading);
  const titleStyle = beside ? { flex: 1, marginStart: hasLeading ? theme.space[2] : 0, minWidth: 0 } : null;

  return (
    <View style={{ height: sceneHeight - INDEX_HERO_OVERLAP }} testID={testID}>
      <HomeArt height={sceneHeight} preserveAspectRatio="none" style={art} testID={`${testID}-backdrop`} width="100%" xml={scene.backdrop} />
      <View pointerEvents="none" style={{ end: sideClear.paddingEnd, position: 'absolute', start: sideClear.paddingStart, top: 0 }}>
        <HomeArt height={sceneHeight} preserveAspectRatio="xMidYMax meet" testID={`${testID}-arch`} width="100%" xml={scene.arch} />
      </View>
      <View style={sideClear}>
        <View
          style={{
            alignItems: 'center',
            alignSelf: 'center',
            flexDirection: 'row',
            justifyContent: 'space-between',
            maxWidth: rowMaxWidth,
            paddingHorizontal: 20,
            paddingTop: top + 3,
            width: '100%',
          }}
          testID={`${testID}-top-row`}
        >
          {leading ?? (onBack ? <BackButton onPress={onBack} testID={`${testID}-back`} /> : null)}
          {title ? (
            <UiText
              accessibilityRole="header"
              numberOfLines={beside ? 1 : undefined}
              style={[{ fontSize: 28, lineHeight: 49 }, titleStyle]}
              variant="displaySm"
            >
              {title}
            </UiText>
          ) : null}
          {caption ? (
            <UiText style={{ color: theme.colors.inkMuted }} variant="caption">
              {caption}
            </UiText>
          ) : null}
          {trailing ? <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }}>{trailing}</View> : null}
        </View>
        {lastRead ? (
          <View style={{ alignItems: 'center', marginTop: archTop + archContentShift(sceneHeight, archTop, top, contentHalfHeight) }} testID={`${testID}-arch-content`}>
            {lastRead}
          </View>
        ) : null}
      </View>
    </View>
  );
}
