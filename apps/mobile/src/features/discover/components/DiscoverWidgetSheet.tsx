import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { MODAL_ORIENTATIONS } from '@/core/layout/modal-orientations';
import { useTheme } from '@/core/theme';
import { useSlideUp } from '@/core/theme/motion';
import { SHEET_CARD_MAX_WIDTH } from '@/features/reader/form-sheet';
import { WidgetAddTrigger } from '@/features/widgets/components/WidgetAddTrigger';
import { UiText, useContrastColors, V2IconTile, V2PillButton, type IconName } from '@/shared/ui';

import { DiscoverWidgetStepCard } from './DiscoverWidgetStepCard';

type WidgetStepKey =
  | 'widgetsHelp.ios.step1'
  | 'widgetsHelp.ios.step2'
  | 'widgetsHelp.ios.step3'
  | 'widgetsHelp.android.step1'
  | 'widgetsHelp.android.step2';

// Steps and copy reuse the Settings widgets help (`widgetsHelp`), so the two never drift apart.
// The third Android step points at the pin button on that page, so it is not repeated here.
const IOS_STEPS: readonly WidgetStepKey[] = ['widgetsHelp.ios.step1', 'widgetsHelp.ios.step2', 'widgetsHelp.ios.step3'];
const ANDROID_STEPS: readonly WidgetStepKey[] = ['widgetsHelp.android.step1', 'widgetsHelp.android.step2'];
// The widget's icon is the Tools row's grid (screens/frames/redesign-v2/OnboardingV2Tour), as the tile beside the title.
const WIDGET_ICON: IconName = { ios: 'square.grid.2x2', android: 'widgets' };

/**
 * The «أضف الودجت» sheet (ADR 0053, DiscoverWidgetSheet; Redesign v2 frame DiscoverV2WidgetSheet). A 44 pt tile and the
 * title, the body, the iPhone and Android steps, the add-widget control, and a full-width «تم». «تم» reads it: `onRead`
 * ticks the row. Tapping the scrim or pressing back closes it without ticking.
 */
export function DiscoverWidgetSheet({
  visible,
  onRead,
  onClose,
}: {
  visible: boolean;
  onRead: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const motion = useSlideUp();

  return (
    <Modal animationType="none" onRequestClose={onClose} supportedOrientations={MODAL_ORIENTATIONS} transparent visible={visible}>
      <View accessibilityViewIsModal style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityLabel={t('discover.close')}
          accessibilityRole="button"
          onPress={onClose}
          style={{ backgroundColor: colors.scrim, bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 }}
          testID="discover-widget-scrim"
        />
        <Animated.View
          entering={motion.entering}
          exiting={motion.exiting}
          style={{
            alignSelf: 'center',
            backgroundColor: theme.colors.surfaceRaised,
            borderTopLeftRadius: theme.radius.xl,
            borderTopRightRadius: theme.radius.xl,
            maxHeight: '85%',
            maxWidth: SHEET_CARD_MAX_WIDTH,
            paddingBottom: theme.space[8],
            paddingHorizontal: theme.space[5],
            paddingTop: theme.space[3],
            width: '100%',
          }}
          testID="discover-widget-card"
        >
          <ScrollView {...HIDDEN_SCROLL_INDICATORS} contentContainerStyle={{ gap: theme.space[4] }}>
            <View style={{ alignSelf: 'center', backgroundColor: colors.lineStrong, borderRadius: 3, height: 5, width: 36 }} />
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }}>
              <V2IconTile icon={WIDGET_ICON} />
              <UiText accessibilityRole="header" style={{ flex: 1, fontSize: 24, lineHeight: 32 }} variant="displayMd">
                {t('discover.widget.title')}
              </UiText>
            </View>
            <UiText tone="muted" variant="body">
              {t('widgetsHelp.intro')}
            </UiText>
            <DiscoverWidgetStepCard steps={IOS_STEPS.map((step) => t(step))} testID="discover-widget-ios" title={t('widgetsHelp.sections.ios')} />
            <DiscoverWidgetStepCard
              steps={ANDROID_STEPS.map((step) => t(step))}
              testID="discover-widget-android"
              title={t('widgetsHelp.sections.android')}
            />
            <WidgetAddTrigger catalogId="nextPrayer" testID="discover-widget-add" />
            <V2PillButton
              chevron={false}
              fullWidth
              label={t('discover.widget.action')}
              onPress={onRead}
              testID="discover-widget-read"
            />
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
