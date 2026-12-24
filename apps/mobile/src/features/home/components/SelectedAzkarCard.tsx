import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText, V2Ring } from '@/shared/ui';

import { adhkarMoon, adhkarSceneAfter, adhkarSceneEvening, adhkarSceneMorning } from '../art/home-v2-art';

import { HomeArt } from '@/shared/ui/HomeArt';

const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };
const CARD_WIDTH = 150;
const CARD_HEIGHT = 196;
const RING_SIZE = 40;
const RING_STROKE = 4;
const CORNER = 12;
// The frame's title top (121) + its line (30) + gap (8) + the count line (18) leaves 19 below.
const TEXT_BOTTOM = 19;

/**
 * One Azkar session in Home's «أذكار مختارة» rail (frame «HomeV2», ADR 0116): a 150 × 196 scene for the session's time
 * of day, the title and today's count, and at the top end corner (the frame's left in Arabic) a progress ring once
 * there is progress or a «ابدأ» chip before. Sessions without a scene of their own (after prayer) use the after-prayer scene.
 */
export function SelectedAzkarCard({
  categoryId,
  title,
  progressText,
  fraction,
  onPress,
  testID = 'home-selected-azkar-card',
}: {
  /** The session's category id: `morning`, `evening`, or any other (the after-prayer scene). */
  categoryId: string;
  title: string;
  progressText: string;
  /** 0 to 1 for the current period. */
  fraction: number;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;
  const locale = useLocale();
  const clamped = Math.min(Math.max(fraction, 0), 1);
  const scene =
    categoryId === 'morning'
      ? {
          art: adhkarSceneMorning,
          background: `linear-gradient(180deg, ${colors.cardGradientEnd}, ${colors.goldBright})`,
          ink: colors.ink,
          moon: false,
        }
      : categoryId === 'evening'
        ? {
            art: adhkarSceneEvening,
            background: `linear-gradient(180deg, ${colors.heroNightTop}, ${colors.heroNightMid})`,
            ink: colors.heroInk,
            moon: true,
          }
        : {
            art: adhkarSceneAfter,
            background: `linear-gradient(180deg, ${colors.heroDayMid}, ${colors.heroDayTop})`,
            ink: colors.heroInk,
            moon: false,
          };

  return (
    <Pressable
      accessibilityLabel={t('common.a11yPair', { label: title, title: progressText })}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        {
          backgroundImage: scene.background,
          borderRadius: 24,
          height: CARD_HEIGHT,
          overflow: 'hidden',
          width: CARD_WIDTH,
        },
        pressed ? { opacity: theme.opacity.pressed } : null,
      ]}
      testID={testID}
    >
      <HomeArt height="100%" style={{ bottom: 0, end: 0, position: 'absolute', start: 0, top: 0 }} width="100%" xml={scene.art} preserveAspectRatio="xMidYMid slice" />
      {scene.moon ? (
        <HomeArt height={54} style={{ position: 'absolute', start: 77, top: 29 }} width={50} xml={adhkarMoon} />
      ) : null}
      {clamped > 0 ? (
        <View style={{ end: CORNER, height: RING_SIZE, position: 'absolute', top: CORNER, width: RING_SIZE }}>
          <V2Ring fill={colors.gold} progress={clamped} size={RING_SIZE} stroke={RING_STROKE} testID={`${testID}-progress`}>
            <UiText style={{ fontSize: 10 }} variant="caption" weight={600}>
              {t('home.dailyProgress.percent', { percent: formatNumber(Math.round(clamped * 100), locale) })}
            </UiText>
          </V2Ring>
        </View>
      ) : (
        <View
          style={{
            alignItems: 'center',
            backgroundColor: colors.surfaceRaised,
            borderRadius: 999,
            flexDirection: 'row',
            gap: 4,
            end: CORNER,
            paddingEnd: 8,
            paddingStart: 6,
            paddingVertical: 5,
            position: 'absolute',
            top: CORNER,
          }}
          testID={`${testID}-start`}
        >
          {/* The frame (Arabic) draws the chevron first; English reads «Start ›», chevron after the word. */}
          {locale === 'ar' ? <Icon color={colors.brand} mirrorInRtl name={CHEVRON} size={12} /> : null}
          <UiText style={{ color: colors.brand }} variant="caption" weight={600}>
            {t('home.azkarRail.start')}
          </UiText>
          {locale === 'ar' ? null : <Icon color={colors.brand} mirrorInRtl name={CHEVRON} size={12} />}
        </View>
      )}
      {/* Anchored to the bottom (where the frame's one-line title ends), so a two-line English title grows upward and the
          count stays on the card. */}
      <View style={{ bottom: TEXT_BOTTOM, end: 14, gap: 8, position: 'absolute', start: 14 }} testID={`${testID}-text`}>
        <UiText style={{ color: scene.ink, fontSize: 22, lineHeight: 30 }} variant="displaySm">
          {title}
        </UiText>
        <UiText style={{ color: scene.ink, opacity: 0.8 }} variant="caption" testID={`${testID}-count`}>
          {progressText}
        </UiText>
      </View>
    </Pressable>
  );
}
