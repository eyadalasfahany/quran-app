import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { type IconName, UiText, V2Card, V2IconTile, V2PillButton } from '@/shared/ui';

const CHART: IconName = { ios: 'chart.bar.fill', android: 'bar_chart' };

/**
 * The stats page before any page is read (screens/frames/redesign-v2/ReadingStatsEmptyV2): a centred gold card with the
 * 64 pt chart tile, the title, what the page will show, the goal as a gold chip, and a «تابع القراءة» pill that opens the
 * reader where the reader left off.
 */
export function ReadingStatsEmpty({
  target,
  onContinue,
  testID = 'reading-stats-empty',
}: {
  target: number;
  onContinue: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  return (
    <V2Card
      style={{ alignItems: 'center', gap: theme.space[3], paddingBottom: 22, paddingHorizontal: 22, paddingTop: 28 }}
      testID={testID}
      variant="gold"
    >
      <V2IconTile icon={CHART} size={64} testID={`${testID}-icon`} />
      <UiText
        accessibilityRole="header"
        align="center"
        tone="ink"
        variant="displaySm"
        style={{ fontSize: 24, lineHeight: 32 }}
      >
        {t('readingStats.empty.title')}
      </UiText>
      <UiText align="center" tone="muted" variant="subhead" style={{ lineHeight: 26 }}>
        {t('readingStats.empty.body')}
      </UiText>
      <View
        style={{
          backgroundColor: theme.colors.chip,
          borderRadius: theme.radius.pill,
          paddingHorizontal: 12,
          paddingVertical: 4,
        }}
        testID={`${testID}-goal`}
      >
        <UiText style={{ color: theme.colors.goldInk }} variant="label" weight={500}>
          {t('readingStats.goalPerDay', { count: target, n: formatNumber(target, locale) })}
        </UiText>
      </View>
      <View style={{ marginTop: theme.space[2] }}>
        <V2PillButton label={t('readingStats.empty.cta')} onPress={onContinue} testID={`${testID}-continue`} />
      </View>
    </V2Card>
  );
}
