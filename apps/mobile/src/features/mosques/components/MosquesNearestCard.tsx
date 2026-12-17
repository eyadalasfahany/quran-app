import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import type { NearbyMosque } from '../data/nearby-mosques';

/** The nearest mosque, over the map (frame MosquesMap). The name opens that mosque. The count opens the list. */
export function MosquesNearestCard({
  count,
  mosque,
  onCountPress,
  onPress,
  testID = 'mosques-nearest',
}: {
  count: number;
  mosque: NearbyMosque;
  /** Opens the sheet on the full list. */
  onCountPress: () => void;
  /** Opens the sheet on this mosque. */
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const name = mosque.name ?? t('mosques.map.unnamed');
  const distance = formatNumber(mosque.distanceM, locale);

  const countLabel = t('mosques.map.count', { count: formatNumber(count, locale) });

  return (
    <View
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderRadius: theme.radius.card,
        gap: theme.space[1],
        marginBottom: theme.space[6],
        marginHorizontal: theme.space[4],
        padding: theme.space[4],
      }}
    >
      <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
        <Pressable
          accessibilityLabel={`${name}${locale === 'ar' ? '، ' : ', '}${t('mosques.map.nearest', { distance })}`}
          accessibilityRole="button"
          onPress={onPress}
          style={{ flexShrink: 1, gap: theme.space[1] }}
          testID={testID}
        >
          <UiText variant="body">{name}</UiText>
          <UiText tone="muted" variant="subhead">
            {t('mosques.map.nearest', { distance })}
          </UiText>
        </Pressable>
        <Pressable accessibilityLabel={countLabel} accessibilityRole="button" onPress={onCountPress} testID={`${testID}-count`}>
          <UiText tone="brand" variant="caption">
            {countLabel}
          </UiText>
        </Pressable>
      </View>
    </View>
  );
}
