import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber } from '@/core/i18n';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { Button, Card, UiText } from '@/shared/ui';

import { ReadingStatsOrnament } from './ReadingStatsOrnament';

/**
 * The stats page before any page is read (screens/frames/khatma-account/ReadingStatsEmpty): the ornament, the title, what
 * the page will show, the goal line, and a full-width «تابع القراءة» that opens the reader where the reader left off.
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
    <Card
      padding={5}
      radius="hero"
      style={{
        alignItems: 'center',
        gap: theme.space[2],
        paddingBottom: theme.space[6],
        paddingTop: theme.space[8],
      }}
      testID={testID}
    >
      <ReadingStatsOrnament />
      <UiText
        accessibilityRole="header"
        align="center"
        tone="ink"
        variant="displaySm"
        style={{ fontSize: 22, lineHeight: 30 }}
      >
        {t('readingStats.empty.title')}
      </UiText>
      <UiText align="center" tone="muted" variant="subhead">
        {t('readingStats.empty.body')}
      </UiText>
      <UiText align="center" tone="muted" variant="caption">
        {t('readingStats.goalPerDay', {
          count: target,
          n: formatNumber(target, locale),
        })}
      </UiText>
      <View style={{ alignSelf: 'stretch', marginTop: theme.space[2] }}>
        <Button
          label={t('readingStats.empty.cta')}
          onPress={onContinue}
          stretch
          variant="primary"
          testID={`${testID}-continue`}
        />
      </View>
    </Card>
  );
}
