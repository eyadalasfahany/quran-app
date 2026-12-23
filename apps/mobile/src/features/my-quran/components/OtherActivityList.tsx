import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { V2GroupTitle, V2ListGroup, V2ListRow } from '@/shared/ui';

export type OtherActivityKey = 'listen' | 'azkar' | 'sibha' | 'hadith' | 'duas';

export type OtherActivityTotals = {
  listenSeconds: number;
  azkarSessions: number;
  tasbih: number;
  hadith: number;
  duas: number;
};

/**
 * «في بقية التطبيق»: listening, Azkar, misbaha, hadith and duas with this period's totals. Each row opens its screen.
 */
export function OtherActivityList({
  totals,
  onOpen,
  testID = 'other-activity',
}: {
  totals: OtherActivityTotals;
  onOpen: (key: OtherActivityKey) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const listenMinutes = Math.round(totals.listenSeconds / 60);
  const rows: { key: OtherActivityKey; title: string; subtitle: string; value: string }[] = [
    {
      key: 'listen',
      title: t('myQuran.dashboard.activity.listen'),
      subtitle: t('myQuran.dashboard.activity.listenSubtitle'),
      value: t('myQuran.dashboard.activity.minutesShort', { formatted: formatNumber(listenMinutes, locale) }),
    },
    {
      key: 'azkar',
      title: t('myQuran.dashboard.activity.azkar'),
      subtitle: t('myQuran.dashboard.activity.azkarSubtitle'),
      value: formatNumber(totals.azkarSessions, locale),
    },
    {
      key: 'sibha',
      title: t('myQuran.dashboard.activity.sibha'),
      subtitle: t('myQuran.dashboard.activity.sibhaSubtitle'),
      value: formatNumber(totals.tasbih, locale),
    },
    {
      key: 'hadith',
      title: t('myQuran.dashboard.activity.hadith'),
      subtitle: t('myQuran.dashboard.activity.hadithSubtitle'),
      value: formatNumber(totals.hadith, locale),
    },
    {
      key: 'duas',
      title: t('myQuran.dashboard.activity.duas'),
      subtitle: t('myQuran.dashboard.activity.duasSubtitle'),
      value: formatNumber(totals.duas, locale),
    },
  ];

  return (
    <>
      <View style={{ paddingTop: 12 }}>
        <V2GroupTitle testID={`${testID}-title`} title={t('myQuran.dashboard.activity.title')} tone="green" />
      </View>
      <V2ListGroup testID={testID}>
        {rows.map((row) => (
          <V2ListRow
            chevron={false}
            key={row.key}
            onPress={() => onOpen(row.key)}
            subtitle={row.subtitle}
            testID={`${testID}-${row.key}`}
            title={row.title}
            value={row.value}
          />
        ))}
      </V2ListGroup>
    </>
  );
}
