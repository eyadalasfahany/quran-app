import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';
import { View } from 'react-native';

import { HomeArt } from '@/features/home/components/HomeArt';

import { indexNumberBadge, indexNumberBadgeDark } from '../art/index-v2-art';

const WIDTH = 40;
const HEIGHT = 50;

/** The arch-topped gold number badge of the index cards (frame «IndexV2»). Decorative: the card's label names it. */
export function SurahNumberBadge({ number, testID }: { number: number; testID?: string }) {
  const locale = useLocale();
  const theme = useTheme();

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: HEIGHT, width: WIDTH }}
      testID={testID}
    >
      <HomeArt height={HEIGHT} style={{ position: 'absolute' }} width={WIDTH} xml={theme.name === 'dark' ? indexNumberBadgeDark : indexNumberBadge} />
      <UiText align="center" style={{ fontSize: 14, left: 0, position: 'absolute', right: 0, top: 18 }} variant="subhead" weight={600}>
        {formatNumber(number, locale)}
      </UiText>
    </View>
  );
}
