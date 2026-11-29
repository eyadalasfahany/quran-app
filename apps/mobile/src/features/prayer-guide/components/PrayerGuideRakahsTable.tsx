import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

import { RAKAHS } from '../data/steps';

/** The «ماذا بعد؟» table: each obligatory prayer and its rak'ahs, in the day's order. */
export function PrayerGuideRakahsTable({ testID = 'prayer-guide-rakahs' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const locale = useLocale();

  return (
    <View
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.line,
        borderRadius: theme.radius.hero,
        borderWidth: theme.stroke.hairline,
        marginHorizontal: theme.space[4],
        overflow: 'hidden',
      }}
      testID={testID}
    >
      <View
        style={{ flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 6, paddingHorizontal: theme.space[4], paddingTop: 10 }}
      >
        <UiText tone="muted" variant="caption">
          {t('prayerGuide.rakahs.prayer')}
        </UiText>
        <UiText tone="muted" variant="caption">
          {t('prayerGuide.rakahs.count')}
        </UiText>
      </View>
      {RAKAHS.map((row, index) => {
        const name = t(`home.salah.${row.prayer}`);
        const count = t('prayerGuide.rakahs.value', { count: formatNumber(row.rakahs, locale) });
        return (
          <View
            accessible
            accessibilityLabel={`${name}, ${count}`}
            key={row.prayer}
            style={{
              alignItems: 'center',
              borderTopColor: colors.line,
              borderTopWidth: index === 0 ? 0 : theme.stroke.hairline,
              flexDirection: 'row',
              justifyContent: 'space-between',
              minHeight: 40,
              paddingHorizontal: theme.space[4],
            }}
            testID={`${testID}-${row.prayer}`}
          >
            <UiText style={{ fontSize: 16 }} variant="body">
              {name}
            </UiText>
            <UiText style={{ fontSize: 22, lineHeight: 30 }} tone="brand" variant="displaySm">
              {count}
            </UiText>
          </View>
        );
      })}
    </View>
  );
}
