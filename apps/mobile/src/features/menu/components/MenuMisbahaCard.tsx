import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText, V2Card } from '@/shared/ui';
import { spokenComma } from '@/shared/ui/v2-tone';

import { MenuMisbahaRing } from './MenuMisbahaRing';

/**
 * The Misbaha card in the continue grid (frame MenuV3): a V2Card with the bead ring above the title. The ring shows the
 * saved count, and the card's label carries it with the preview (today's total).
 */
export function MenuMisbahaCard({
  title,
  preview,
  count,
  target,
  onPress,
  testID,
}: {
  title: string;
  preview: string;
  count: number;
  target: number | null;
  onPress: () => void;
  testID: string;
}) {
  const theme = useTheme();
  const locale = useLocale();
  const { t } = useTranslation();
  const countLabel =
    target === null
      ? t('sibha.counter.plain', { current: formatNumber(count, locale) })
      : t('sibha.counter.value', {
          current: formatNumber(count, locale),
          total: formatNumber(target, locale),
        });

  return (
    <V2Card
      accessibilityLabel={`${title}${spokenComma(locale)}${countLabel}${spokenComma(locale)}${preview}`}
      onPress={onPress}
      style={{ alignItems: 'center', flex: 1, gap: theme.space[2] }}
      testID={testID}
    >
      <MenuMisbahaRing count={count} target={target} testID={`${testID}-ring`} />
      <UiText variant="displaySm">{title}</UiText>
      <UiText numberOfLines={2} testID={`${testID}-preview`} tone="muted" variant="caption">
        {preview}
      </UiText>
    </V2Card>
  );
}
