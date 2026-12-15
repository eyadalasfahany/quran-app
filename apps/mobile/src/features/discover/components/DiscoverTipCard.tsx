import { duration } from '@quran/design-tokens';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { useLocale } from '@/core/i18n';
import { formatNumber } from '@/core/i18n/numbers';
import { easeOut } from '@/core/theme/motion';
import { useTheme } from '@/core/theme';
import { GradientFill, UiText } from '@/shared/ui';

import { useDiscoverState } from '../hooks/useDiscover';
import { DISCOVER_ENTRIES, tourKeyFor, type DiscoverId } from '../registry';
import { completeTourStep, endTour, skipTourStep } from '../store';
import { DiscoverTipCloseButton } from './DiscoverTipCloseButton';
import { DiscoverTipNextButton } from './DiscoverTipNextButton';
import { DiscoverTipTextButton } from './DiscoverTipTextButton';

/** The pointer's side, in points (a square turned 45°, half of it under the card). */
const TIP_POINTER = 12;
// The frame's tip radius (22); no radius token is 22.
const TIP_RADIUS = 22;

/**
 * The guided tour's tip for one step (ADR 0053, amended 3 Nov 2026; screens/frames/redesign-v2/DiscoverV2Tip). It shows
 * only while the tour is on `id`: the step's line, «الخطوة ٣ من ١٣», and ✕ to end the tour. A show step offers
 * «التالي» (done, next step) and «تخطي» (done as seen, next step); an action step offers «تخطي» only, because doing the
 * action is what completes it. The card is a brand gradient (iconTileStart to iconTileEnd). `pointer` draws the arrow
 * under the card, for a tip placed right above its control. It fades in (also under Reduce Motion, since a fade is calm)
 * and is announced as it appears.
 */
export function DiscoverTipCard({ id, pointer = false, testID }: { id: DiscoverId; pointer?: boolean; testID?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const { colors } = theme;
  const { tourStep } = useDiscoverState();
  const index = DISCOVER_ENTRIES.findIndex((entry) => entry.id === id);
  const entry = DISCOVER_ENTRIES[index];

  if (tourStep !== id || entry === undefined) {
    return null;
  }

  return (
    <Animated.View entering={FadeIn.duration(duration.standard).easing(easeOut)} testID={testID ?? `discover-tip-${id}`}>
      {/* The pointer hangs in the margin under the card, so the card itself can clip its gradient to its corners. */}
      <View style={{ marginBottom: pointer ? theme.space[2] : 0 }}>
        <View
          accessibilityLiveRegion="polite"
          style={{
            borderRadius: TIP_RADIUS,
            gap: theme.space[2],
            overflow: 'hidden',
            paddingBottom: theme.space[4],
            paddingEnd: theme.space[2],
            paddingStart: theme.space[5],
            paddingTop: theme.space[2],
          }}
        >
          <GradientFill colors={[colors.iconTileStart, colors.iconTileEnd]} direction="vertical" />
          <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
            <UiText style={{ color: colors.heroAccent }} variant="caption" weight={600}>
              {t('discover.tour.stepOf', {
                current: formatNumber(index + 1, locale),
                total: formatNumber(DISCOVER_ENTRIES.length, locale),
              })}
            </UiText>
            <DiscoverTipCloseButton label={t('discover.tour.end')} onPress={endTour} testID="discover-tip-end" />
          </View>
          <View style={{ gap: theme.space[3], paddingEnd: theme.space[3] }}>
            <UiText accessibilityRole="text" style={{ color: colors.heroInk }} variant="subhead" weight={500}>
              {t(tourKeyFor(entry))}
            </UiText>
            <View style={{ alignItems: 'center', alignSelf: 'flex-end', flexDirection: 'row', gap: theme.space[2] }}>
              <DiscoverTipTextButton label={t('discover.tour.skip')} onPress={skipTourStep} testID="discover-tip-skip" />
              {entry.step === 'show' ? (
                <DiscoverTipNextButton label={t('discover.tour.next')} onPress={completeTourStep} testID="discover-tip-next" />
              ) : null}
            </View>
          </View>
        </View>
        {pointer ? (
          // The arrow under the card, aimed at the control the tip names. It takes the gradient's end colour.
          <View
            importantForAccessibility="no"
            style={{
              alignSelf: 'center',
              backgroundColor: colors.iconTileEnd,
              bottom: -TIP_POINTER / 2,
              height: TIP_POINTER,
              position: 'absolute',
              transform: [{ rotate: '45deg' }],
              width: TIP_POINTER,
            }}
            testID="discover-tip-pointer"
          />
        ) : null}
      </View>
    </Animated.View>
  );
}
