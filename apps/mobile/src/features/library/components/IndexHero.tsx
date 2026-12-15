import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';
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
export function IndexHero({ lastRead, testID = 'index-hero' }: { lastRead?: ReactNode; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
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
        <UiText accessibilityRole="header" style={{ fontSize: 28, lineHeight: 49 }} variant="displaySm">
          {t('library.index.title')}
        </UiText>
        <UiText style={{ color: theme.colors.inkMuted }} variant="caption">
          {t('library.index.count', { n: formatNumber(114, locale) })}
        </UiText>
      </View>
      {lastRead ? <View style={{ alignItems: 'center', marginTop: 67 }}>{lastRead}</View> : null}
    </View>
  );
}
