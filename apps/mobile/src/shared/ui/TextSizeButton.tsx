import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from './UiText';

/**
 * The «Aa» text size button of every reader (Azkar, Duas and Hadith): a 44 pt plain target. IconButton draws only icons, so
 * the glyph is text here. It opens the size control; `open` is read as expanded.
 */
export function TextSizeButton({
  open,
  onPress,
  testID = 'text-size-button',
}: {
  open: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <Pressable
      accessibilityLabel={t('azkar.reader.textSize')}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: theme.size.touchTarget,
        minWidth: theme.size.touchTarget,
        opacity: pressed ? theme.opacity.pressed : 1,
      })}
      testID={testID}
    >
      <UiText tone={open ? 'brand' : 'muted'} variant="subhead" weight={600}>
        {t('azkar.reader.textSizeGlyph')}
      </UiText>
    </Pressable>
  );
}
