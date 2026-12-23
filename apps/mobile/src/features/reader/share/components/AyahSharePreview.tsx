import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';

import { useTheme } from '@/core/theme';

import { PREVIEW_SHADOW } from '../share-style';

import { AyahShareCard, type AyahShareCardProps } from './AyahShareCard';

// Frame AyahShareImage: the preview card's corner is 20 pt, and the box pads 12 pt (theme space 3) on every side.
const CARD_RADIUS = 20;

/**
 * The preview of the share image: the card, rounded and shadowed, centred in a box of the given height, with no box of
 * its own behind it. The card is as large as fits the box without cropping, bound by the width or by the height
 * (ADR 0120 item 4). The box is one image for assistive technology; the card inside is hidden from it.
 */
export function AyahSharePreview({
  height,
  aspect,
  cardProps,
  label,
  testID = 'ayah-share-preview',
}: {
  height: number;
  /** The card's height ÷ width. */
  aspect: number;
  cardProps: Omit<AyahShareCardProps, 'width' | 'ref' | 'onLayout'>;
  label: string;
  testID?: string;
}) {
  const theme = useTheme();
  const [boxWidth, setBoxWidth] = useState<number | null>(null);

  const onLayout = (event: LayoutChangeEvent) => {
    setBoxWidth(event.nativeEvent.layout.width);
  };

  const pad = theme.space[3];
  const cardWidth =
    boxWidth === null ? null : Math.max(0, Math.min(boxWidth - 2 * pad, (height - 2 * pad) / aspect));

  return (
    <View
      accessibilityLabel={label}
      accessibilityRole="image"
      accessible
      onLayout={onLayout}
      style={{
        alignItems: 'center',
        height,
        justifyContent: 'center',
        padding: pad,
        width: '100%',
      }}
      testID={testID}
    >
      {cardWidth === null ? null : (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ borderRadius: CARD_RADIUS, boxShadow: PREVIEW_SHADOW }}
        >
          <View style={{ borderRadius: CARD_RADIUS, overflow: 'hidden' }}>
            <AyahShareCard {...cardProps} width={cardWidth} />
          </View>
        </View>
      )}
    </View>
  );
}
