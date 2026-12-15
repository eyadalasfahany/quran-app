import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText, V2Card } from '@/shared/ui';
import { spokenComma } from '@/shared/ui/v2-tone';

import { MenuMisbahaRing } from './MenuMisbahaRing';

/**
 * The Misbaha card in the continue grid (frame MenuV3): a V2Card with the decorative bead ring above the title. The
 * preview carries today's count, so the card's label includes it.
 */
export function MenuMisbahaCard({
  title,
  preview,
  onPress,
  testID,
}: {
  title: string;
  preview: string;
  onPress: () => void;
  testID: string;
}) {
  const theme = useTheme();
  const locale = useLocale();

  return (
    <V2Card
      accessibilityLabel={`${title}${spokenComma(locale)}${preview}`}
      onPress={onPress}
      style={{ alignItems: 'center', flex: 1, gap: theme.space[2] }}
      testID={testID}
    >
      <MenuMisbahaRing testID={`${testID}-ring`} />
      <UiText variant="displaySm">{title}</UiText>
      <UiText numberOfLines={2} testID={`${testID}-preview`} tone="muted" variant="caption">
        {preview}
      </UiText>
    </V2Card>
  );
}
