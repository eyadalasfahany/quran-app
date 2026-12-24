import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';

import { HomeArt } from './HomeArt';
import { Icon, type IconName } from './Icon';
import { indexNumberBadge, indexNumberBadgeDark } from './art/index-v2-art';
import { UiText } from './UiText';

const WIDTH = 40;
const HEIGHT = 50;
const ARCH_PATH = 'M2 42V20.7C2 11.4 13.9 7.4 20 2C26.1 7.4 38 11.4 38 20.7V42C38 46 36 48 32 48H8C4 48 2 46 2 42Z';
/**
 * The arch path's length in its 40 by 50 viewBox. Computed numerically (a throwaway script): each curve sampled at
 * 200,000 steps and its chords summed, giving 140.10.
 */
export const ARCH_BADGE_LENGTH = 140.1;
const STROKE = 2.5;
const CHECK: IconName = { ios: 'checkmark', android: 'check' };

/**
 * The arch-topped gold number badge of the index cards (frame «IndexV2»). Decorative: the card's label names it.
 * `label` replaces the formatted number (a hadith number such as «12a»). `progress` (0 to 1) draws the arch outline in
 * gold over a track instead of the art; `done` draws the full outline with a check in place of the number.
 */
export function ArchNumberBadge({
  number,
  label,
  progress,
  done = false,
  testID,
}: {
  number?: number;
  label?: string;
  /** 0 to 1; values outside the range are clamped. */
  progress?: number;
  done?: boolean;
  testID?: string;
}) {
  const locale = useLocale();
  const theme = useTheme();
  const { colors } = theme;
  const outlined = done || progress !== undefined;
  const fraction = done ? 1 : Math.min(Math.max(progress ?? 0, 0), 1);
  const text = label ?? (number !== undefined ? formatNumber(number, locale) : undefined);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: HEIGHT, width: WIDTH }}
      testID={testID}
    >
      {outlined ? (
        <Svg height={HEIGHT} style={{ position: 'absolute' }} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width={WIDTH}>
          <Path d={ARCH_PATH} fill="none" stroke={colors.cardStroke} strokeWidth={STROKE} />
          {/* At 0 nothing is drawn: the round cap alone would show as a dot. */}
          {fraction > 0 ? (
            <Path
              d={ARCH_PATH}
              fill="none"
              stroke={colors.gold}
              strokeDasharray={ARCH_BADGE_LENGTH}
              strokeDashoffset={ARCH_BADGE_LENGTH * (1 - fraction)}
              strokeLinecap="round"
              strokeWidth={STROKE}
              testID={testID ? `${testID}-arc` : undefined}
            />
          ) : null}
        </Svg>
      ) : (
        <HomeArt height={HEIGHT} style={{ position: 'absolute' }} width={WIDTH} xml={theme.name === 'dark' ? indexNumberBadgeDark : indexNumberBadge} />
      )}
      {done ? (
        <View style={{ alignItems: 'center', height: 16, justifyContent: 'center', start: 12, position: 'absolute', top: 17, width: 16 }}>
          <Icon color={colors.goldInk} name={CHECK} size={16} testID={testID ? `${testID}-check` : undefined} />
        </View>
      ) : text !== undefined ? (
        <UiText
          adjustsFontSizeToFit
          align="center"
          minimumFontScale={0.6}
          numberOfLines={1}
          style={{ end: 0, fontSize: 14, position: 'absolute', start: 0, top: 18 }}
          variant="subhead"
          weight={600}
        >
          {text}
        </UiText>
      ) : null}
    </View>
  );
}
