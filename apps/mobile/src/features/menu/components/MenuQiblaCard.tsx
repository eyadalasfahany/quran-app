import { useLocale } from '@/core/i18n';
import { UiText, V2Card } from '@/shared/ui';
import { spokenComma } from '@/shared/ui/v2-tone';

import { MenuQiblaDial } from './MenuQiblaDial';

/**
 * The Qibla card in the continue grid (frame MenuV3): a V2Card with the decorative dial above the title and the bearing
 * line. `bearing` comes from the saved or GPS location (no new location request); without one the dial has no needle.
 */
export function MenuQiblaCard({
  title,
  preview,
  bearing,
  onPress,
  testID,
}: {
  title: string;
  preview: string;
  bearing: number | null;
  onPress: () => void;
  testID: string;
}) {
  const locale = useLocale();

  return (
    <V2Card
      accessibilityLabel={`${title}${spokenComma(locale)}${preview}`}
      onPress={onPress}
      style={{ alignItems: 'center', flex: 1, gap: 10 }}
      testID={testID}
    >
      <MenuQiblaDial bearing={bearing} testID={`${testID}-dial`} />
      <UiText variant="displaySm">{title}</UiText>
      <UiText numberOfLines={2} style={{ fontSize: 11 }} testID={`${testID}-preview`} tone="muted" variant="caption">
        {preview}
      </UiText>
    </V2Card>
  );
}
