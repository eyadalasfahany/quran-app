import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { SegmentedControl } from '@/shared/ui';

import { SHARE_SHAPES, type ShareShape } from '../ayah-image-fit';

// Frame AyahShareImage: each option starts with a small outline of its shape.
const GLYPH_LONG = 16;
const GLYPH_SHORT = 9;
const GLYPH_RADIUS = 2;
const GLYPH_STROKE = 1.5;

/** The image's shape: 9:16 (tall) or 16:9 (wide), on the shared segmented control (ADR 0120 item 14). */
export function ShareShapePicker({
  value,
  onChange,
  testID = 'share-shape',
}: {
  value: ShareShape;
  onChange: (shape: ShareShape) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <SegmentedControl
      label={t('reader.share.shapeLabel')}
      onChange={onChange}
      options={SHARE_SHAPES.map((shape) => ({
        key: shape,
        label: t(`reader.share.shape.${shape}`),
        leading: (
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{
              borderColor: shape === value ? theme.colors.brand : theme.colors.inkMuted,
              borderRadius: GLYPH_RADIUS,
              borderWidth: GLYPH_STROKE,
              height: shape === 'portrait' ? GLYPH_LONG : GLYPH_SHORT,
              width: shape === 'portrait' ? GLYPH_SHORT : GLYPH_LONG,
            }}
            testID={`${testID}-${shape}-glyph`}
          />
        ),
      }))}
      testID={testID}
      value={value}
    />
  );
}
