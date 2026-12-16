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
const TAFSIR_ICON: IconName = { ios: 'book', android: 'menu_book' };
const IMAGE_ICON: IconName = { ios: 'photo', android: 'image' };

/**
 * Asks how to share the ayah: as text, with the selected tafsir, or as an image (ADR 0120). A bottom sheet in the
 * Redesign v2 style: a grabber, a header, and one group of rows in the green tone. The tafsir row is present only when
 * a selected tafsir is installed and this ayah has a passage. Tapping the scrim, back or close calls onCancel.
 */
export function ShareChoiceSheet({
  visible,
  subtitle,
  onShareText,
  onShareTafsir,
  tafsirTitle,
  tafsirHint,
  onShareImage,
  onCancel,
  onDismiss,
  testID = 'share-choice',
}: {
  visible: boolean;
  subtitle: string;
  onShareText: () => void;
  /** Set when the selected tafsir is installed and this ayah has a passage. The row is hidden otherwise. */
  onShareTafsir?: () => void;
  tafsirTitle?: string;
  tafsirHint?: string;
  onShareImage: () => void;
  onCancel: () => void;
  /** iOS calls this after the sheet has left the screen, so a share sheet can present. */
  onDismiss?: () => void;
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
      onDismiss={onDismiss}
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
              {onShareTafsir !== undefined && tafsirTitle !== undefined && tafsirHint !== undefined ? (
                <V2ListRow
                  icon={TAFSIR_ICON}
                  onPress={onShareTafsir}
                  subtitle={tafsirHint}
                  testID={`${testID}-tafsir`}
                  title={tafsirTitle}
                  tone="green"
                />
              ) : null}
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
