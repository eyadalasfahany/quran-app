import { ActivityIndicator, Image, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { themes, useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

import type { GuideImageId } from '../data/images';
import { useGuideImage } from '../hooks/useGuideImage';

const CARD_HEIGHT = 252;
const DRAWING_SIZE = 236;

/**
 * The step's illustration on a paper card (ADR 0101). The drawing is one colour (its darkness is its opacity), tinted
 * brand. In dark mode it keeps a warm paper card, like a framed sketch, because tinting the drawing light on a dark
 * card would turn it into a negative. Until the image has downloaded the card is empty; offline before the first
 * download it says the picture will show when connected. The words of the step never depend on it.
 */
export function PrayerGuideSketch({
  id,
  title,
  testID = 'prayer-guide-sketch',
}: {
  id: GuideImageId;
  /** The step's title, for the image's label. */
  title: string;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const image = useGuideImage(id);
  const dark = theme.name === 'dark';
  const paper = dark ? themes.sepia.colors.surface : theme.colors.surfaceRaised;
  const ink = dark ? themes.light.colors.brand : theme.colors.brand;

  return (
    <View
      accessibilityLabel={t('prayerGuide.sketchLabel', { title })}
      accessibilityRole="image"
      accessible
      style={{
        alignItems: 'center',
        backgroundColor: paper,
        borderColor: colors.line,
        borderRadius: theme.radius.hero,
        borderWidth: dark ? 0 : theme.stroke.hairline,
        height: CARD_HEIGHT,
        justifyContent: 'center',
        marginHorizontal: theme.space[4],
        overflow: 'hidden',
      }}
      testID={testID}
    >
      {image.status === 'ready' ? (
        <Image
          resizeMode="contain"
          source={{ uri: image.uri }}
          style={{ height: DRAWING_SIZE, tintColor: ink, width: DRAWING_SIZE }}
          testID={`${testID}-image`}
        />
      ) : image.status === 'loading' ? (
        <ActivityIndicator color={ink} testID={`${testID}-loading`} />
      ) : (
        <UiText style={{ color: themes.light.colors.inkMuted }} testID={`${testID}-offline`} variant="caption">
          {t('prayerGuide.imageOffline')}
        </UiText>
      )}
    </View>
  );
}
