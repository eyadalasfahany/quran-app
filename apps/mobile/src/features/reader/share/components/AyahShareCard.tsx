import type { ShareCardPalette } from '@quran/design-tokens';
import { useState, type ComponentProps } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';

import { quranFontFamily, uiFontFamilies } from '@/core/theme';

import type { CardRef } from '../capture-ayah-image';
import type { AyahImagePart } from '../ayah-image-text';
import {
  CAPTION_SIZE,
  CARD_GAP,
  CARD_PADDING_BOTTOM,
  CARD_PADDING_TOP,
  CARD_PADDING_X,
  DIVIDER_DIAMOND,
  DIVIDER_GAP,
  DIVIDER_LINE_HEIGHT,
  DIVIDER_LINE_WIDTH,
  MARK_BORDER,
  MARK_CLEARANCE,
  MARK_PAD_X,
  MARK_PAD_Y,
  MARK_SIZE,
  MARK_TOP,
  MIN_IMAGE_HEIGHT,
  QURAN_LINE_HEIGHT,
  toPoints,
} from '../ayah-image-fit';
import { paletteBackground } from '../share-style';

import { AyahShareArt } from './AyahShareArt';

// The props are shared by the preview and the captured image: both draw this card (ADR 0120 item 4).
export type AyahShareCardProps = {
  /** Layout points. Every length in the card is an image px from ayah-image-fit, scaled by width / IMAGE_WIDTH. */
  width: number;
  /** The ayat as one paragraph, exactly as ayahImageText built them. Used as the ayat's accessibility label. */
  text: string;
  /** The same ayat, one part each (ayahImageParts): the text as stored, and its « ﴿N﴾» marker, drawn in the accent. */
  parts: readonly AyahImagePart[];
  caption: string;
  /** «بواسطة تطبيق طيبة», or null when the switch is off. */
  mark: string | null;
  palette: ShareCardPalette;
  /** Quran text size in image px (one of QURAN_TEXT_SIZES). */
  fontSize: number;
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
 * The share image: the «بواسطة» pill, the ayat with their accent markers, a gold divider and the caption, over the
 * palette's background and art (frame AyahShareImageCard). Drawn at any width; square-cornered.
 */
export function AyahShareCard({
  width,
  text,
  parts,
  caption,
  mark,
  palette,
  fontSize,
  captionDirection,
  onLayout,
  ref,
  accessibilityLabel,
  testID = 'ayah-share-card',
}: AyahShareCardProps) {
  const px = (value: number) => toPoints(value, width);
  // The art layer covers the whole card, so its height is the card's laid-out height (known after the first layout).
  const [cardHeight, setCardHeight] = useState<number | null>(null);

  const handleLayout = (event: LayoutChangeEvent) => {
    setCardHeight(event.nativeEvent.layout.height);
    onLayout?.(event);
  };

  // Each ayah, then a space and its marker, with one space between ayat. The part text is never split or restyled.
  const ayat = parts.flatMap((part, index) => {
    const nodes = [
      part.text,
      ' ',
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
          minHeight: px(MIN_IMAGE_HEIGHT),
          overflow: 'hidden',
          paddingBottom: px(CARD_PADDING_BOTTOM),
          paddingHorizontal: px(CARD_PADDING_X),
          paddingTop: px(CARD_PADDING_TOP + (mark ? MARK_CLEARANCE : 0)),
          width,
        },
        paletteBackground(palette),
        palette.stroke === null ? null : { borderColor: palette.stroke, borderWidth: 1 },
      ]}
      testID={testID}
    >
      <AyahShareArt
        art={palette.art}
        height={cardHeight ?? px(MIN_IMAGE_HEIGHT)}
        testID={`${testID}-art`}
        width={width}
      />
      {mark ? (
        <View
          style={{ alignItems: 'center', left: 0, position: 'absolute', right: 0, top: px(MARK_TOP) }}
          testID={`${testID}-mark-row`}
        >
          <View
            style={{
              alignSelf: 'center',
              backgroundColor: palette.chip,
              borderColor: palette.chipLine,
              borderRadius: 999,
              borderWidth: px(MARK_BORDER),
              paddingHorizontal: px(MARK_PAD_X),
              paddingVertical: px(MARK_PAD_Y),
            }}
          >
            <Text
              allowFontScaling={false}
              style={{
                color: palette.chipInk,
                fontFamily: uiFontFamilies[500],
                fontSize: px(MARK_SIZE),
                textAlign: 'center',
                writingDirection: captionDirection,
              }}
              testID={`${testID}-mark`}
            >
              {mark}
            </Text>
          </View>
        </View>
      ) : null}
      <Text
        accessibilityLabel={text}
        allowFontScaling={false}
        style={{
          color: palette.ink,
          fontFamily: quranFontFamily,
          fontSize: px(fontSize),
          lineHeight: px(fontSize * QURAN_LINE_HEIGHT),
          textAlign: 'center',
          writingDirection: 'rtl',
        }}
        testID={`${testID}-text`}
      >
        {ayat}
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
