import { HomeArt } from '@/features/home/components/HomeArt';
import { useTheme } from '@/core/theme';

import { sibhaCalmScene, sibhaCalmSceneDark } from '../art/sibha-v2-art';

/**
 * The misbaha's calm scene (frame «SibhaV2»): the sky, the soft glow behind the counter, full-bleed under the status bar.
 * It picks the dark twin by the resolved theme, as the Mushaf index does. Decorative, so it is hidden from screen readers
 * and takes no touches; the screen draws its controls over it.
 */
export function SibhaBackdrop({ testID = 'sibha-backdrop' }: { testID?: string }) {
  const theme = useTheme();
  const xml = theme.name === 'dark' ? sibhaCalmSceneDark : sibhaCalmScene;

  return (
    <HomeArt
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      style={{ bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 }}
      testID={testID}
      width="100%"
      xml={xml}
    />
  );
}
