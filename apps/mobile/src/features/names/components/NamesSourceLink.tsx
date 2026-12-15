import type { TypeToken } from '@quran/design-tokens';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, UiText } from '@/shared/ui';

const SOURCE = { ios: 'text.book.closed', android: 'library_books' } as const;

/**
 * The names list's source line. With `onPress` it is a link (book glyph, brand ink) that opens the source hadith;
 * without it, plain muted text.
 */
export function NamesSourceLink({
  label,
  onPress,
  variant,
  align,
  testID = 'names-source-link',
}: {
  label: string;
  onPress?: () => void;
  variant: TypeToken;
  align?: 'center';
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (onPress === undefined) {
    return (
      <UiText align={align} style={{ color: theme.colors.inkMuted }} testID={testID} variant={variant}>
        {label}
      </UiText>
    );
  }

  return (
    <Pressable
      accessibilityHint={t('names.source.openHint')}
      accessibilityLabel={label}
      accessibilityRole="link"
      hitSlop={theme.space[2]}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        alignSelf: align === 'center' ? 'center' : 'flex-start',
        flexDirection: 'row',
        gap: theme.space[2],
        minHeight: 28,
        opacity: pressed ? theme.opacity.pressed : 1,
      })}
      testID={testID}
    >
      <Icon color={theme.colors.brand} name={SOURCE} size={theme.size.iconSm} />
      <UiText align={align} tone="brand" variant={variant}>
        {label}
      </UiText>
    </Pressable>
  );
}
