import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useTheme } from '@/core/theme';
import { PLAYER_PATTERN_SVG } from '@/features/audio/art/player-v2-art';
import { GradientFill } from '@/shared/ui/GradientFill';
import { UiText } from '@/shared/ui/UiText';
import { HOME_TITLE } from '@/shared/ui/V2SectionHeader';
import { V2PillButton } from '@/shared/ui/V2PillButton';

import { AvatarStack } from './AvatarStack';

const CLUSTER = [
  { seat: 0, icon: 'crescent' },
  { seat: 1, icon: 'star' },
  { seat: 2, icon: 'compass' },
] as const;

/**
 * «العب مع الآخرين» on Home (frame HomeV3): the one brand-green card in Home's body, so the game stands out, with three
 * members' icons and its two ways in: «أنشئ غرفة» in gold and «ادخل غرفة» outlined.
 */
export function PlayTogetherHomeCard({ onCreate, onJoin, testID = 'play-together-home' }: { onCreate: () => void; onJoin: () => void; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;

  return (
    <View style={{ backgroundColor: colors.brandSurface, borderRadius: theme.radius.hero, gap: 14, overflow: 'hidden', padding: 18 }} testID={testID}>
      <GradientFill colors={[colors.iconTileStart, colors.iconTileEnd]} direction="diagonal" offsets={[0, 0.71]} />
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: 0.6 }]}>
        <SvgXml height={250} style={{ left: -60, position: 'absolute', top: -40 }} width={300} xml={PLAYER_PATTERN_SVG} />
      </View>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
          <UiText accessibilityRole="header" style={{ color: colors.heroInk, ...HOME_TITLE }} variant="displayMd">
            {t('quizRooms.home.title')}
          </UiText>
          <UiText style={{ color: colors.heroAccent }} variant="subhead" weight={600}>
            {t('quizRooms.home.headline')}
          </UiText>
          <UiText style={{ fontSize: 13 }} tone="onBrandMuted" variant="caption">
            {t('quizRooms.home.line')}
          </UiText>
        </View>
        <AvatarStack members={CLUSTER} overlap={10} size={38} surface={colors.iconTileEnd} testID={`${testID}-cluster`} />
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <V2PillButton chevron={false} fullWidth label={t('quizRooms.home.create')} onPress={onCreate} testID={`${testID}-create`} tone="onHeroGold" />
        </View>
        <View style={{ flex: 1 }}>
          <V2PillButton chevron={false} fullWidth label={t('quizRooms.home.join')} onPress={onJoin} testID={`${testID}-join`} tone="onHeroOutline" />
        </View>
      </View>
    </View>
  );
}
