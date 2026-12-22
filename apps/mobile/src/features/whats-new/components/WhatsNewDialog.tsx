import type { Href } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  findNodeHandle,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';

import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { MODAL_ORIENTATIONS } from '@/core/layout/modal-orientations';
import { useWindowClass } from '@/core/layout/useWindowClass';
import { useSlideUp, useTheme } from '@/core/theme';
import { ConfirmDialogButton } from '@/shared/ui/ConfirmDialogButton';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';
import { useContrastColors } from '@/shared/ui/useContrastColors';

import { WhatsNewImageFade } from './WhatsNewImageFade';
import { WhatsNewItemRow } from './WhatsNewItemRow';

/**
 * The card's largest width: 340 in a compact window (screens/, WhatsNew) and 480 in a medium or expanded one
 * (screens/, WhatsNewExpanded). It is never wider than the window less 24 pt on each side.
 */
const CARD_MAX_WIDTH = 340;
const CARD_MAX_WIDTH_WIDE = 480;
const CARD_SCREEN_MARGIN = 24;
/** The text and buttons sit inside the card's side padding plus this inset; the image runs edge to edge (screens/, WhatsNew). */
const INNER_INSET = 6;
/** The header icon's circle and glyph when there is no image (screens/, WhatsNewNoImage), and its gap above. */
const ICON_CIRCLE = 64;
const ICON_GLYPH = 28;
const ICON_TOP = 10;
/** An image not loaded by then is replaced by the icon, so the popup never waits on, or shows, a broken image. */
export const IMAGE_TIMEOUT_MS = 3000;
// The header's icon without an image: one generic icon for every announcement (developer, 30 Nov 2026).
const HEADER_ICON: IconName = { ios: 'sparkles', android: 'auto_awesome' };

/** One row of the release note, ready to draw: `href` null means the row only informs and can't be tapped. */
export type WhatsNewItem = { title: string; body: string; href: Href | null; icon: IconName };

/**
 * The «What's new» popup (ADR 0103, Revision 1; screens/ WhatsNew, WhatsNewNoImage, WhatsNewEnglish): a centred card
 * over the dimmed scrim with the release's image (or a generic icon), its title and optional intro, then its items, and
 * one «OK» button. The image, text and items scroll inside the card when they don't fit; the button stays on the card.
 * A row with an href is a button (`onItem`). The scrim and Android back close it like «OK». The card slides up as it
 * opens, and only fades under Reduce Motion.
 */
export function WhatsNewDialog({
  visible,
  title,
  intro,
  imageUrl,
  items,
  okLabel,
  onItem,
  onOk,
  onHidden,
  testID = 'whats-new-dialog',
}: {
  visible: boolean;
  title: string;
  intro: string | null;
  imageUrl: string | null;
  items: readonly WhatsNewItem[];
  okLabel: string;
  onItem(index: number): void;
  onOk(): void;
  /** After the dialog has fully hidden: iOS's Modal `onDismiss`, and on Android as soon as it is closed. */
  onHidden?(): void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const slide = useSlideUp();
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const windowClass = useWindowClass();
  const cardWidth = Math.min(
    windowClass === 'compact' ? CARD_MAX_WIDTH : CARD_MAX_WIDTH_WIDE,
    windowWidth - CARD_SCREEN_MARGIN * 2,
  );
  // Kept per URL, so a new announcement's image starts fresh.
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const titleRef = useRef<ComponentRef<typeof View>>(null);
  const imageLoaded = imageUrl !== null && loadedUrl === imageUrl;
  const showImage = imageUrl !== null && failedUrl !== imageUrl;

  useEffect(() => {
    if (!visible || imageUrl === null || imageLoaded || !showImage) {
      return undefined;
    }
    const timer = setTimeout(() => setFailedUrl(imageUrl), IMAGE_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [imageLoaded, imageUrl, showImage, visible]);

  // Android's Modal has no onDismiss; it is gone as soon as `visible` turns false.
  const wasVisible = useRef(visible);
  useEffect(() => {
    if (wasVisible.current && !visible && Platform.OS !== 'ios') {
      onHidden?.();
    }
    wasVisible.current = visible;
  }, [onHidden, visible]);

  // VoiceOver and TalkBack start on the title once the modal is on screen.
  const focusTitle = () => {
    const tag = titleRef.current ? findNodeHandle(titleRef.current) : null;
    if (typeof tag === 'number') {
      AccessibilityInfo.setAccessibilityFocus(tag);
    }
  };

  return (
    <Modal
      animationType="fade"
      onDismiss={onHidden}
      onRequestClose={onOk}
      onShow={focusTitle}
      statusBarTranslucent
      supportedOrientations={MODAL_ORIENTATIONS}
      testID={`${testID}-modal`}
      transparent
      visible={visible}
    >
      <View style={styles.root} testID={testID}>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.scrim }]} />
        <Pressable accessible={false} onPress={onOk} style={StyleSheet.absoluteFill} testID={`${testID}-scrim`} />
        <Animated.View
          accessibilityLabel={t('whatsNew.dialogLabel')}
          accessibilityViewIsModal
          entering={slide.entering}
          role="dialog"
          style={{
            alignSelf: 'center',
            backgroundColor: theme.colors.surfaceRaised,
            borderColor: colors.cardStroke,
            borderRadius: theme.radius.xl,
            // The hairline is for dark mode only, as on ConfirmDialog.
            borderWidth: theme.name === 'dark' ? theme.stroke.hairline : 0,
            boxShadow: theme.shadows.glass,
            // A short window (landscape, large text) or a long list scrolls; the button always stays on the card.
            maxHeight: windowHeight - CARD_SCREEN_MARGIN * 2,
            width: cardWidth,
          }}
          testID={`${testID}-card`}
        >
          {/* A separate clipping layer, so the shadow above stays outside while the image takes the card's corners. */}
          <View style={[styles.clip, { borderRadius: theme.radius.xl, paddingBottom: theme.space[4] }]}>
            <ScrollView {...HIDDEN_SCROLL_INDICATORS} bounces={false} style={styles.content} testID={`${testID}-content`}>
              {showImage ? (
                <View>
                  <Image
                    accessibilityIgnoresInvertColors
                    accessibilityLabel={t('whatsNew.a11yImage')}
                    accessibilityRole="image"
                    accessible
                    onError={() => setFailedUrl(imageUrl)}
                    onLoad={() => setLoadedUrl(imageUrl)}
                    resizeMode="cover"
                    source={{ uri: imageUrl }}
                    style={{
                      aspectRatio: 16 / 9,
                      backgroundColor: colors.fillSecondary,
                      width: '100%',
                    }}
                    testID={`${testID}-image`}
                  />
                  <WhatsNewImageFade color={theme.colors.surfaceRaised} testID={`${testID}-image-fade`} />
                </View>
              ) : (
                <View
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  style={{
                    alignItems: 'center',
                    alignSelf: 'center',
                    backgroundColor: colors.brandSurface,
                    borderRadius: theme.radius.pill,
                    height: ICON_CIRCLE,
                    justifyContent: 'center',
                    marginTop: theme.size.sheetGap + ICON_TOP,
                    width: ICON_CIRCLE,
                  }}
                  testID={`${testID}-icon`}
                >
                  <Icon color={colors.onBrandSurface} name={HEADER_ICON} size={ICON_GLYPH} />
                </View>
              )}
              <View
                style={{
                  gap: theme.space[1],
                  paddingHorizontal: theme.size.sheetGap + INNER_INSET,
                  // 20 under the image's fade and under the icon alike (screens/, WhatsNew, Revision 1).
                  paddingTop: theme.space[5],
                }}
              >
                <View accessible accessibilityRole="header" ref={titleRef} testID={`${testID}-title`}>
                  <UiText align="center" variant="title">
                    {title}
                  </UiText>
                </View>
                {intro !== null ? (
                  <UiText align="center" testID={`${testID}-intro`} tone="muted" variant="subhead">
                    {intro}
                  </UiText>
                ) : null}
              </View>
              <View
                role="list"
                style={{ marginTop: theme.space[3], paddingHorizontal: theme.size.sheetGap + INNER_INSET }}
                testID={`${testID}-items`}
              >
                {items.map((item, index) => (
                  <WhatsNewItemRow
                    body={item.body}
                    icon={item.icon}
                    key={`${index}-${item.title}`}
                    onPress={item.href !== null ? () => onItem(index) : undefined}
                    separator={index < items.length - 1}
                    testID={`${testID}-item-${index}`}
                    title={item.title}
                  />
                ))}
              </View>
            </ScrollView>
            <View style={{ marginTop: theme.space[4], paddingHorizontal: theme.size.sheetGap + INNER_INSET }}>
              <ConfirmDialogButton label={okLabel} onPress={onOk} testID={`${testID}-ok`} tone="brand" />
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  clip: { flexShrink: 1, overflow: 'hidden' },
  content: { flexGrow: 0, flexShrink: 1 },
  root: {
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
});
