import { useRef, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, findNodeHandle, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { MODAL_ORIENTATIONS } from '@/core/layout/modal-orientations';
import { useSlideUp, useTheme } from '@/core/theme';
import { V2ListGroup } from '@/shared/ui/V2ListGroup';
import { V2PillButton } from '@/shared/ui/V2PillButton';
import { UiText } from '@/shared/ui/UiText';
import { useModalHidden } from '@/shared/ui/useModalHidden';

import { INTRO_ICON } from '../art/intro-icons';
import type { BadgeArt } from '../art/badge-images';

import { BadgeMedal } from './BadgeMedal';
import { RewardsIntroPoint } from './RewardsIntroPoint';
import { SheetGrabber } from './SheetGrabber';

/** The sheet's largest width on a wide window; it is the window's width below it. */
const SHEET_MAX_WIDTH = 480;
/** The intro's medal: the platinum mushaf, drawn 44 pt (screens/frames/rewards, RewardsIntro). */
const MEDAL_ART: BadgeArt = 'mushaf';
/** The sheet's bottom padding: the frame's 40 pt, or the home-indicator inset plus one step (16 pt), whichever is larger. */
const SHEET_BOTTOM_MIN = 40;

/**
 * The one-time intro to «الأوسمة والمواظبة» (screens/frames/rewards, RewardsIntro): a bottom sheet over the dimmed Home,
 * with the feature's medal, one line of purpose, three points and two actions. «حسنًا» closes it; «عرض الأوسمة» closes it
 * and then opens the rewards screen (`onOpenRewards`, called once the sheet has hidden). The scrim and the back gesture
 * close it like «حسنًا». The medal is decorative: the title is what a screen reader announces first.
 */
export function RewardsIntroDialog({
  visible,
  onClose,
  onOpenRewards,
  onHidden,
  testID = 'rewards-intro',
}: {
  visible: boolean;
  onClose: () => void;
  onOpenRewards: () => void;
  /** After the sheet has fully hidden, on both platforms. */
  onHidden?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;
  const slide = useSlideUp();
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const titleRef = useRef<ComponentRef<typeof View>>(null);
  const onDismiss = useModalHidden(visible, onHidden);

  // VoiceOver and TalkBack start on the title once the sheet is on screen.
  const focusTitle = () => {
    const tag = titleRef.current ? findNodeHandle(titleRef.current) : null;
    if (typeof tag === 'number') {
      AccessibilityInfo.setAccessibilityFocus(tag);
    }
  };

  return (
    <Modal
      animationType="fade"
      onDismiss={onDismiss}
      onRequestClose={onClose}
      onShow={focusTitle}
      statusBarTranslucent
      supportedOrientations={MODAL_ORIENTATIONS}
      transparent
      visible={visible}
    >
      <View style={styles.root} testID={testID}>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} />
        <Pressable accessible={false} onPress={onClose} style={StyleSheet.absoluteFill} testID={`${testID}-scrim`} />
        <Animated.View
          accessibilityViewIsModal
          entering={slide.entering}
          exiting={slide.exiting}
          role="dialog"
          style={{
            alignSelf: 'center',
            backgroundColor: colors.surfaceRaised,
            borderTopLeftRadius: theme.radius.xl,
            borderTopRightRadius: theme.radius.xl,
            gap: 14,
            maxHeight: windowHeight - insets.top - theme.space[4],
            paddingBottom: Math.max(insets.bottom + theme.space[4], SHEET_BOTTOM_MIN),
            paddingHorizontal: 20,
            paddingTop: 10,
            width: Math.min(windowWidth, SHEET_MAX_WIDTH),
          }}
          testID={`${testID}-sheet`}
        >
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <SheetGrabber />
          </View>
          <ScrollView
            {...HIDDEN_SCROLL_INDICATORS}
            bounces={false}
            contentContainerStyle={{ gap: 14 }}
            style={{ flexGrow: 0, flexShrink: 1 }}
            testID={`${testID}-body`}
          >
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <BadgeMedal art={MEDAL_ART} size={44} state="earned" tier="platinum" testID={`${testID}-medal`} />
              </View>
              <View accessible accessibilityRole="header" ref={titleRef} style={{ flex: 1 }} testID={`${testID}-title`}>
                <UiText style={{ fontSize: 24, lineHeight: 42 }} variant="displaySm" weight={700}>
                  {t('rewards.intro.title')}
                </UiText>
              </View>
            </View>
            <UiText style={{ fontSize: 15, lineHeight: 24 }} tone="muted" variant="body">
              {t('rewards.intro.body')}
            </UiText>
            <V2ListGroup testID={`${testID}-points`}>
              <RewardsIntroPoint
                body={t('rewards.intro.pageBody')}
                icon={INTRO_ICON.page}
                testID={`${testID}-point-page`}
                title={t('rewards.intro.pageTitle')}
                tone="green"
              />
              <RewardsIntroPoint
                body={t('rewards.intro.missedBody')}
                icon={INTRO_ICON.missed}
                testID={`${testID}-point-missed`}
                title={t('rewards.intro.missedTitle')}
                tone="gold"
              />
              <RewardsIntroPoint
                body={t('rewards.intro.badgesBody')}
                icon={INTRO_ICON.badges}
                testID={`${testID}-point-badges`}
                title={t('rewards.intro.badgesTitle')}
                tone="neutral"
              />
            </V2ListGroup>
          </ScrollView>
          <View style={{ gap: 14 }}>
            <V2PillButton chevron={false} fullWidth label={t('rewards.intro.ok')} onPress={onClose} testID={`${testID}-ok`} />
            <Pressable
              accessibilityLabel={t('rewards.intro.view')}
              accessibilityRole="link"
              onPress={onOpenRewards}
              style={{
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: 44,
              }}
              testID={`${testID}-open`}
            >
              <UiText style={{ color: colors.brand, fontSize: 16 }} variant="body" weight={600}>
                {t('rewards.intro.view')}
              </UiText>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    bottom: 0,
    justifyContent: 'flex-end',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
});
