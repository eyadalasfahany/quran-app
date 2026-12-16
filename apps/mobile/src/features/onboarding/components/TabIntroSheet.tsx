import { useEffect, useRef, type ComponentRef } from 'react';
import {
  AccessibilityInfo,
  findNodeHandle,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { MODAL_ORIENTATIONS } from '@/core/layout/modal-orientations';
import { useWidthClass } from '@/core/layout/useWindowClass';
import { spring, useSlideUp, useTheme } from '@/core/theme';
import type { IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';
import { V2IconTile } from '@/shared/ui/V2IconTile';
import { V2ListGroup } from '@/shared/ui/V2ListGroup';
import { V2PillButton } from '@/shared/ui/V2PillButton';
import { useContrastColors } from '@/shared/ui/useContrastColors';
import type { V2Tone } from '@/shared/ui/v2-tone';

import { TabIntroRow } from './TabIntroRow';

/** The card's widest in a medium, expanded or landscape window, and the margin it keeps from the window's edges. */
const CARD_MAX_WIDTH = 480;
const CARD_SCREEN_MARGIN = 24;
/** Padding: a bottom sheet has 10 above (the grabber sits in it), 20 at the sides and 40 below (or the safe area plus
 * 16, if that is more); the card, which has no grabber, has 24 above and below. */
const PAD_TOP_SHEET = 10;
const PAD_SIDE = 20;
const PAD_BOTTOM_SHEET_MIN = 40;
const PAD_CARD = 24;
/** The gap between the sheet's blocks: the header, the line, the rows and the button (screens/frames/redesign-v2). */
const SHEET_GAP = 14;
/** A drag down past 80 pt, or a fling faster than 800 pt/s, dismisses the sheet; otherwise it springs back. */
const DISMISS_DISTANCE = 80;
const DISMISS_VELOCITY = 800;

/** Follows a downward drag, never above the rest position (the sheet does not move up). */
function followDrag(offset: SharedValue<number>, translationY: number) {
  'worklet';
  offset.value = Math.max(0, translationY);
}

/** Springs the sheet back to rest when a drag ends short of the dismiss distance. */
function springBack(offset: SharedValue<number>) {
  'worklet';
  offset.value = withSpring(0, spring());
}

/**
 * The intro sheet a tab shows the first time it is opened (ADR 0119 §2, §7, ADR 0116; screens/frames/redesign-v2/
 * TabIntroV2Home): the tab's icon beside its name, one line, three rows in a list group and a full-width pill «حسنًا».
 * Compact windows get a bottom sheet with a grabber, which a swipe down also dismisses; medium, expanded and landscape
 * get a centred card at most 480 pt wide. The scrim, the button, Android back and the swipe all call `onDismiss`. The
 * title takes accessibility focus when the sheet shows. The sheet slides up, and only fades under Reduce Motion. The
 * strings arrive translated.
 */
export function TabIntroSheet({
  visible,
  icon,
  title,
  line,
  rows,
  okLabel,
  onDismiss,
  onHidden,
  testID = 'tab-intro-sheet',
}: {
  visible: boolean;
  icon: IconName;
  title: string;
  line: string;
  rows: readonly { icon: IconName; tone: V2Tone; title: string; line: string }[];
  okLabel: string;
  onDismiss(): void;
  /** After the sheet has fully hidden: iOS's Modal `onDismiss`, and on Android as soon as `visible` turns false. */
  onHidden?(): void;
  testID?: string;
}) {
  const theme = useTheme();
  const colors = useContrastColors();
  const slide = useSlideUp();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  // Width decides the shape, not the layout class: a landscape phone gets the centred card (ADR 0036).
  const compact = useWidthClass() === 'compact';
  const titleRef = useRef<ComponentRef<typeof View>>(null);
  const translateY = useSharedValue(0);

  // Android's Modal has no onDismiss; it is gone as soon as `visible` turns false.
  const wasVisible = useRef(visible);
  useEffect(() => {
    if (wasVisible.current && !visible && Platform.OS !== 'ios') {
      onHidden?.();
    }
    wasVisible.current = visible;
  }, [onHidden, visible]);

  // VoiceOver and TalkBack start on the title once the modal is on screen. A swipe that dismissed the sheet leaves
  // it dragged, so each showing starts at rest.
  const onShow = () => {
    translateY.value = 0;
    const tag = titleRef.current ? findNodeHandle(titleRef.current) : null;
    if (typeof tag === 'number') {
      AccessibilityInfo.setAccessibilityFocus(tag);
    }
  };

  const pan = usePanGesture({
    // A downward drag of 10 pt starts it; a mostly horizontal one does not. Only the compact bottom sheet swipes.
    activeOffsetY: 10,
    enabled: compact,
    failOffsetX: [-20, 20],
    onUpdate: (event) => {
      'worklet';
      followDrag(translateY, event.translationY);
    },
    onDeactivate: (event) => {
      'worklet';
      if (event.translationY > DISMISS_DISTANCE || event.velocityY > DISMISS_VELOCITY) {
        scheduleOnRN(onDismiss);
      } else {
        springBack(translateY);
      }
    },
  });

  const dragStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));

  const cardWidth = Math.min(CARD_MAX_WIDTH, windowWidth - CARD_SCREEN_MARGIN * 2);
  const shape = compact
    ? {
        alignSelf: 'stretch' as const,
        backgroundColor: theme.colors.surfaceRaised,
        borderTopLeftRadius: theme.radius.xl,
        borderTopRightRadius: theme.radius.xl,
        paddingBottom: Math.max(PAD_BOTTOM_SHEET_MIN, insets.bottom + theme.space[4]),
        paddingTop: PAD_TOP_SHEET,
      }
    : {
        alignSelf: 'center' as const,
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.line,
        // The hairline is for dark mode only, as on WhatsNewDialog.
        borderRadius: theme.radius.xl,
        borderWidth: theme.name === 'dark' ? theme.stroke.hairline : 0,
        paddingBottom: PAD_CARD,
        paddingTop: PAD_CARD,
        width: cardWidth,
      };

  return (
    <Modal
      animationType="none"
      onDismiss={onHidden}
      onRequestClose={onDismiss}
      onShow={onShow}
      statusBarTranslucent
      supportedOrientations={MODAL_ORIENTATIONS}
      testID={`${testID}-modal`}
      transparent
      visible={visible}
    >
      <GestureHandlerRootView style={[styles.root, { justifyContent: compact ? 'flex-end' : 'center' }]} testID={testID}>
        <Pressable
          accessibilityLabel={okLabel}
          accessibilityRole="button"
          onPress={onDismiss}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.scrim }]}
          testID={`${testID}-scrim`}
        />
        <GestureDetector gesture={pan}>
          <Animated.View
            accessibilityLabel={title}
            accessibilityViewIsModal
            entering={slide.entering}
            exiting={slide.exiting}
            role="dialog"
            style={[
              shape,
              dragStyle,
              {
                boxShadow: theme.shadows.glass,
                gap: SHEET_GAP,
                paddingHorizontal: PAD_SIDE,
              },
            ]}
            testID={`${testID}-card`}
          >
            {compact ? (
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={{
                  alignSelf: 'center',
                  backgroundColor: theme.colors.lineStrong,
                  borderRadius: theme.size.grabberRadius,
                  height: theme.size.grabberHeight,
                  marginTop: 6,
                  width: theme.size.grabberWidthCompact,
                }}
                testID={`${testID}-grabber`}
              />
            ) : null}
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }}>
              <V2IconTile icon={icon} />
              <View
                accessible
                accessibilityRole="header"
                ref={titleRef}
                style={{ flex: 1 }}
                testID={`${testID}-title`}
              >
                <UiText style={{ fontSize: 24, lineHeight: 32 }} variant="displayMd">
                  {title}
                </UiText>
              </View>
            </View>
            <UiText testID={`${testID}-line`} tone="muted" variant="subhead">
              {line}
            </UiText>
            <View role="list" testID={`${testID}-rows`}>
              <V2ListGroup>
                {rows.map((row, index) => (
                  <TabIntroRow
                    icon={row.icon}
                    key={`${index}-${row.title}`}
                    line={row.line}
                    testID={`${testID}-row-${index}`}
                    title={row.title}
                    tone={row.tone}
                  />
                ))}
              </V2ListGroup>
            </View>
            <V2PillButton
              chevron={false}
              fullWidth
              label={okLabel}
              onPress={onDismiss}
              testID={`${testID}-ok`}
            />
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
});
