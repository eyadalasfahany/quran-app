import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText, V2Card } from '@/shared/ui';
import { spokenComma } from '@/shared/ui/v2-tone';

/**
 * A plain Menu card in the continue grid (frame MenuV3): a V2Card with its title (Amiri) and an optional muted preview
 * line. The whole card is one button, labelled with its title and preview.
 */
export function MenuGridCard({
  title,
  preview,
  onPress,
  testID,
}: {
  title: string;
  preview?: string;
  onPress: () => void;
  testID: string;
}) {
  const theme = useTheme();
  const locale = useLocale();
  const label = preview ? `${title}${spokenComma(locale)}${preview}` : title;

  return (
    <V2Card accessibilityLabel={label} onPress={onPress} style={{ flex: 1, gap: theme.space[2] }} testID={testID}>
      <UiText variant="displaySm">{title}</UiText>
      {preview ? (
        <UiText numberOfLines={2} testID={`${testID}-preview`} tone="muted" variant="caption">
          {preview}
        </UiText>
      ) : null}
    </V2Card>
  );
}
