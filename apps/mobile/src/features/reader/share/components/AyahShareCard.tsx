import type { ShareCardPalette } from '@quran/design-tokens';
import { useState, type ComponentProps } from 'react';
import { Image, Text, View, type LayoutChangeEvent } from 'react-native';

import { quranFontFamily, uiFontFamilies } from '@/core/theme';

import appLogo from '../../../../../assets/images/icon.png';

import type { CardRef } from '../capture-ayah-image';
import type { AyahImagePart } from '../ayah-image-text';
import {
  CAPTION_SIZE,
  CARD_GAP,
  CARD_PADDING_BOTTOM,
  CARD_PADDING_TOP,
  DIVIDER_DIAMOND,
  DIVIDER_GAP,
  DIVIDER_LINE_HEIGHT,
  DIVIDER_LINE_WIDTH,
  LOGO_GAP,
  LOGO_RADIUS,
  QURAN_LINE_HEIGHT,
  SHARE_SHAPE_SPECS,
  toPoints,
  type ShareShape,
} from '../ayah-image-fit';
import { paletteBackground } from '../share-style';

import { quranGlyphChildren } from '@/shared/ui/quran-glyph-children';

import { AyahShareArt } from './AyahShareArt';

// The props are shared by the preview and the captured image: both draw this card (ADR 0120 item 4).
export type AyahShareCardProps = {
  /** Layout points. Every length in the card is an image px from ayah-image-fit, scaled by width / the shape's width. */
  width: number;
  /** The image's shape: 9:16 or 16:9. The card is at least that tall, and taller only when even the smallest text needs it. */
  shape: ShareShape;
  /** The ayat as one paragraph, exactly as ayahImageText built them. Used as the ayat's accessibility label; drawn through the glyph map (ADR 0142). */
  text: string;
  /** The same ayat, one part each (ayahImageParts): the text as stored, and its « ﴿N﴾» marker, drawn in the accent. */
  parts: readonly AyahImagePart[];
  caption: string;
  /** The Taybah app icon at the top of the card, or hidden when the switch is off. */
  showLogo: boolean;
  palette: ShareCardPalette;
  /** Quran text size in image px (one of the shape's textSizes). */
  fontSize: number;
  /**
   * A riwayah's own font family (ADR 0100). With a face the text is drawn as stored, with no Hafs glyph map, and each
   * ayah's mark follows its text with nothing between them (the mark already starts with its own space when the source has one).
   */
  face?: string;
  captionDirection: 'rtl' | 'ltr';
  onLayout?: (event: LayoutChangeEvent) => void;
  /**
   * The screen captures this view with captureAyahImage. Typed as CardRef rather than Ref<View>: in RN 0.88 the View
   * type is a function component, so Ref<View> does not accept the ref the Skia capture hands back (brief fallback).
   */
  ref?: CardRef;
  accessibilityLabel?: string;
  testID?: string;
};

/**
 * The share image: the Taybah logo, the ayat with their accent markers, a gold divider and the caption, over the
 * palette's background and art (frame AyahShareImageCard). Drawn at any width; square-cornered.
 */
export function AyahShareCard({
  width,
  shape,
  text,
  parts,
  caption,
  showLogo,
  palette,
  fontSize,
  face,
  captionDirection,
  onLayout,
  ref,
  accessibilityLabel,
  testID = 'ayah-share-card',
}: AyahShareCardProps) {
  const px = (value: number) => toPoints(value, width, shape);
  const spec = SHARE_SHAPE_SPECS[shape];
  // The art layer covers the whole card, so its height is the card's laid-out height (known after the first layout).
  const [cardHeight, setCardHeight] = useState<number | null>(null);

  const handleLayout = (event: LayoutChangeEvent) => {
    setCardHeight(event.nativeEvent.layout.height);
    onLayout?.(event);
  };

  // Each ayah, then a space and its marker, with one space between ayat. A riwayah's mark follows its text directly.
  // The part text is never split or restyled.
  const between = face === undefined ? ' ' : '';
  const ayat = parts.flatMap((part, index) => {
    const nodes = [
      part.text,
      between,
      <Text key={`${index}-marker`} style={{ color: palette.accent }}>
        {part.marker}
      </Text>,
    ];
    return index < parts.length - 1 ? [...nodes, ' '] : nodes;
  });

  const lineWidth = Math.max(0.5, px(DIVIDER_LINE_WIDTH));
  const lineHeight = Math.max(0.5, px(DIVIDER_LINE_HEIGHT));

  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="image"
      collapsable={false}
      onLayout={handleLayout}
      // CardRef (Skia's view ref) and RN 0.88's View ref types differ; the capture only needs the native handle.
      ref={ref as unknown as ComponentProps<typeof View>['ref']}
      style={[
        {
          alignItems: 'center',
          gap: px(CARD_GAP),
          justifyContent: 'center',
          minHeight: px(spec.height),
          overflow: 'hidden',
          paddingBottom: px(CARD_PADDING_BOTTOM),
          paddingHorizontal: px(spec.paddingX),
          paddingTop: px(showLogo ? spec.logoTop + spec.logoSize + LOGO_GAP : CARD_PADDING_TOP),
          width,
        },
        paletteBackground(palette),
        palette.stroke === null ? null : { borderColor: palette.stroke, borderWidth: 1 },
      ]}
      testID={testID}
    >
      <AyahShareArt
        art={palette.art}
        height={cardHeight ?? px(spec.height)}
        shape={shape}
        testID={`${testID}-art`}
        width={width}
      />
      {showLogo ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          style={{ alignItems: 'center', left: 0, position: 'absolute', right: 0, top: px(spec.logoTop) }}
          testID={`${testID}-mark-row`}
        >
          <Image
            source={appLogo}
            style={{
              borderRadius: px(spec.logoSize) * LOGO_RADIUS,
              height: px(spec.logoSize),
              width: px(spec.logoSize),
            }}
            testID={`${testID}-mark`}
          />
        </View>
      ) : null}
      <Text
        accessibilityLabel={text}
        allowFontScaling={false}
        style={{
          color: palette.ink,
          fontFamily: face ?? quranFontFamily,
          fontSize: px(fontSize),
          lineHeight: px(fontSize * QURAN_LINE_HEIGHT),
          textAlign: 'center',
          writingDirection: 'rtl',
        }}
        testID={`${testID}-text`}
      >
        {face === undefined ? quranGlyphChildren(ayat) : ayat}
      </Text>
      <View
        style={{ alignItems: 'center', flexDirection: 'row', gap: px(DIVIDER_GAP), opacity: 0.6 }}
        testID={`${testID}-divider`}
      >
        <View style={{ backgroundColor: palette.accent, height: lineHeight, width: lineWidth }} />
        <View
          style={{
            backgroundColor: palette.accent,
            height: px(DIVIDER_DIAMOND),
            transform: [{ rotate: '45deg' }],
            width: px(DIVIDER_DIAMOND),
          }}
        />
        <View style={{ backgroundColor: palette.accent, height: lineHeight, width: lineWidth }} />
      </View>
      <Text
        allowFontScaling={false}
        style={{
          color: palette.caption,
          fontFamily: uiFontFamilies[500],
          fontSize: px(CAPTION_SIZE),
          writingDirection: captionDirection,
        }}
        testID={`${testID}-caption`}
      >
        {caption}
      </Text>
    </View>
  );
}
