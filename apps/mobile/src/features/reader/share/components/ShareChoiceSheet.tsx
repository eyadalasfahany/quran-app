import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { MODAL_ORIENTATIONS } from '@/core/layout/modal-orientations';
import { useTheme } from '@/core/theme';
import { useSlideUp } from '@/core/theme/motion';
import { SHEET_CARD_MAX_WIDTH } from '@/features/reader/form-sheet';
import { SheetHeader, useContrastColors, V2ListGroup, V2ListRow, type IconName } from '@/shared/ui';

// Frame AyahShareChoice: the sheet floats 8 pt from the screen edges and the bottom, with the bottom safe area on top.
const EDGE = 8;
// Frame AyahShareChoice: 28 pt corners, padding 10 / 18 / 22, 14 pt between the blocks.
const CORNER = 28;
const PADDING_TOP = 10;
const PADDING_X = 18;
const PADDING_BOTTOM = 22;
const GAP = 14;
// The grabber is 40 × 5 with radius 3 (frame AyahShareChoice). No token matches, so it stays local.
const GRABBER_WIDTH = 40;
const GRABBER_HEIGHT = 5;

const TEXT_ICON: IconName = { ios: 'text.alignright', android: 'notes' };
const IMAGE_ICON: IconName = { ios: 'photo', android: 'image' };

/**
 * Asks how to share the ayah: as text or as an image (ADR 0120 item 2). A bottom sheet in the Redesign v2 style, built
 * like DiscoverWidgetSheet: a grabber, a header with the subtitle and a close button, and one group of two rows, both
 * in the green tone. Tapping the scrim, pressing back or the close button calls onCancel.
 */
export function ShareChoiceSheet({
  visible,
  subtitle,
  onShareText,
  onShareImage,
  onCancel,
  testID = 'share-choice',
}: {
  visible: boolean;
  subtitle: string;
  onShareText: () => void;
  onShareImage: () => void;
  onCancel: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  // Read from the context, not the hook: without a provider (a test, a preview) the sheet pads by 0 instead of throwing.
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const motion = useSlideUp();

  return (
    <Modal
      animationType="none"
      onRequestClose={onCancel}
      supportedOrientations={MODAL_ORIENTATIONS}
      transparent
      visible={visible}
    >
      <View accessibilityViewIsModal style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          onPress={onCancel}
          style={{ backgroundColor: colors.scrim, bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 }}
          testID={`${testID}-scrim`}
        />
        <View
          pointerEvents="box-none"
          style={{
            alignItems: 'center',
            paddingBottom: EDGE + bottomInset,
            paddingHorizontal: EDGE,
          }}
        >
          <Animated.View
            entering={motion.entering}
            exiting={motion.exiting}
            style={{
              backgroundColor: theme.colors.surfaceRaised,
              borderRadius: CORNER,
              gap: GAP,
              maxWidth: SHEET_CARD_MAX_WIDTH,
              paddingBottom: PADDING_BOTTOM,
              paddingHorizontal: PADDING_X,
              paddingTop: PADDING_TOP,
              width: '100%',
            }}
            testID={`${testID}-panel`}
          >
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{
                alignSelf: 'center',
                backgroundColor: colors.lineStrong,
                borderRadius: GRABBER_HEIGHT / 2,
                height: GRABBER_HEIGHT,
                width: GRABBER_WIDTH,
              }}
            />
            <SheetHeader
              closeLabel={t('reader.share.close')}
              onClose={onCancel}
              size="compact"
              subtitle={subtitle}
              testID={`${testID}-header`}
              title={t('reader.share.choiceTitle')}
            />
            <V2ListGroup testID={`${testID}-options`}>
              <V2ListRow
                icon={TEXT_ICON}
                onPress={onShareText}
                subtitle={t('reader.share.asTextHint')}
                testID={`${testID}-text`}
                title={t('reader.share.asText')}
                tone="green"
              />
              <V2ListRow
                icon={IMAGE_ICON}
                onPress={onShareImage}
                subtitle={t('reader.share.asImageHint')}
                testID={`${testID}-image`}
                title={t('reader.share.asImage')}
                tone="green"
              />
            </V2ListGroup>
          </Animated.View>
        </View>
      </View>
    </Modal>
  );
}
