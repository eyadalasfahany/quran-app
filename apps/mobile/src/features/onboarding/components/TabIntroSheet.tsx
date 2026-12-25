import { useRef, type ComponentRef, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  findNodeHandle,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { MODAL_ORIENTATIONS } from '@/core/layout/modal-orientations';
import { useWidthClass } from '@/core/layout/useWindowClass';
import { useSlideUp, useTheme } from '@/core/theme';
import { ModalSheet } from '@/features/reader/components/ModalSheet';
import type { IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';
import { V2IconTile } from '@/shared/ui/V2IconTile';
import { V2ListGroup } from '@/shared/ui/V2ListGroup';
import { V2PillButton } from '@/shared/ui/V2PillButton';
import { useContrastColors } from '@/shared/ui/useContrastColors';
import { useModalHidden } from '@/shared/ui/useModalHidden';
import type { V2Tone } from '@/shared/ui/v2-tone';

import { TabIntroRow } from './TabIntroRow';

/** The card's widest in a medium, expanded or landscape window, and the margin it keeps from the window's edges. */
const CARD_MAX_WIDTH = 480;
const CARD_SCREEN_MARGIN = 24;
const PAD_SIDE = 20;
const PAD_CARD = 24;
/** The gap between the sheet's blocks: the header, the line, the rows and the button (screens/frames/redesign-v2). */
const SHEET_GAP = 14;
/**
 * The intro sheet a tab shows the first time it is opened (ADR 0119 §2, §7, ADR 0116; screens/frames/redesign-v2/
 * TabIntroV2Home): the tab's icon beside its name, one line, three rows in a list group and a full-width pill «حسنًا».
 * Compact windows get the app's sheet (ADR 0139), which opens at half and drags; medium, expanded and landscape
 * get a centred card at most 480 pt wide. The scrim, the button, Android back and the swipe all call `onDismiss`. The
 * title takes accessibility focus when the sheet shows. The sheet slides up, and only fades under Reduce Motion. The
 * strings arrive translated.
 */
export function TabIntroSheet({
  visible,
  icon,
  title,
  line,
  slot,
  rows = [],
  okLabel,
  onDismiss,
  onHidden,
  testID = 'tab-intro-sheet',
}: {
  visible: boolean;
  icon: IconName;
  title: string;
  line?: string;
  /** Between the line and the rows: a control of the sheet's own (the room's how-to parts). */
  slot?: ReactNode;
  /** Left out, the sheet is its line and slot alone (a deed's meaning in the muhasaba). */
  rows?: readonly { icon: IconName; tone: V2Tone; title: string; line: string }[];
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
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  // Width decides the shape, not the layout class: a landscape phone gets the centred card (ADR 0036).
  const compact = useWidthClass() === 'compact';
  const titleRef = useRef<ComponentRef<typeof View>>(null);

  const onModalDismiss = useModalHidden(visible && !compact, compact ? undefined : onHidden);

  // VoiceOver and TalkBack start on the title once the modal is on screen.
  const onShow = () => {
    const tag = titleRef.current ? findNodeHandle(titleRef.current) : null;
    if (typeof tag === 'number') {
      AccessibilityInfo.setAccessibilityFocus(tag);
    }
  };

  const header = (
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
  );
  const body = (
    <>
      {line ? (
        <UiText testID={`${testID}-line`} tone="muted" variant="subhead">
          {line}
        </UiText>
      ) : null}
      {slot}
      {rows.length > 0 ? <View role="list" testID={`${testID}-rows`}>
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
      </View> : null}
    </>
  );
  const ok = (
    <V2PillButton
      chevron={false}
      fullWidth
      label={okLabel}
      onPress={onDismiss}
      testID={`${testID}-ok`}
    />
  );

  if (compact) {
    return (
      <ModalSheet
        footer={ok}
        gap={SHEET_GAP}
        header={header}
        label={title}
        onClose={onDismiss}
        onHidden={onHidden}
        onShow={onShow}
        testID={testID}
        visible={visible}
      >
        {body}
      </ModalSheet>
    );
  }

  return (
    <Modal
      animationType="none"
      onDismiss={onModalDismiss}
      onRequestClose={onDismiss}
      onShow={onShow}
      statusBarTranslucent
      supportedOrientations={MODAL_ORIENTATIONS}
      testID={`${testID}-modal`}
      transparent
      visible={visible}
    >
      <View style={[StyleSheet.absoluteFill, { justifyContent: 'center' }]} testID={testID}>
        <Pressable
          accessibilityLabel={okLabel}
          accessibilityRole="button"
          onPress={onDismiss}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.scrim }]}
          testID={`${testID}-scrim`}
        />
        <Animated.View
          accessibilityLabel={title}
          accessibilityViewIsModal
          entering={slide.entering}
          exiting={slide.exiting}
          role="dialog"
          style={{
            alignSelf: 'center',
            backgroundColor: theme.colors.surfaceRaised,
            borderColor: colors.line,
            borderRadius: theme.radius.xl,
            // The hairline is for dark mode only, as on WhatsNewDialog.
            borderWidth: theme.name === 'dark' ? theme.stroke.hairline : 0,
            boxShadow: theme.shadows.glass,
            gap: SHEET_GAP,
            maxHeight: windowHeight - insets.top - insets.bottom - theme.space[4] * 2,
            paddingHorizontal: PAD_SIDE,
            paddingVertical: PAD_CARD,
            width: Math.min(CARD_MAX_WIDTH, windowWidth - CARD_SCREEN_MARGIN * 2),
          }}
          testID={`${testID}-card`}
        >
          {header}
          {/* A landscape phone is shorter than the card, so the rows scroll and the button stays in view. */}
          <ScrollView
            {...HIDDEN_SCROLL_INDICATORS}
            bounces={false}
            contentContainerStyle={{ gap: SHEET_GAP }}
            style={{ flexGrow: 0, flexShrink: 1 }}
          >
            {body}
          </ScrollView>
          {ok}
        </Animated.View>
      </View>
    </Modal>
  );
}
