import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { SHEET_CARD_MAX_WIDTH } from '@/features/reader/form-sheet';
import { UiText } from '@/shared/ui';

import type { NearbyMosque } from '../data/nearby-mosques';

/** The nearest mosque, over the map (frame MosquesMap). The name opens that mosque. The count opens the list. */
export function MosquesNearestCard({
  attribution = '',
  count,
  mosque,
  onCountPress,
  onPress,
  testID = 'mosques-nearest',
}: {
  /** The data's credit. Its licence asks for it wherever the list is shown, so it sits on the card and stays readable. */
  attribution?: string;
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

  const countLabel = t('mosques.map.count', { count, number: formatNumber(count, locale) });

  return (
    // As wide as a sheet at most, centred over an iPad's map.
    <View style={{ alignSelf: 'center', maxWidth: SHEET_CARD_MAX_WIDTH, width: '100%' }} testID={`${testID}-column`}>
      <View
        style={{
          backgroundColor: theme.colors.surfaceRaised,
          borderRadius: theme.radius.card,
          gap: theme.space[1],
          marginBottom: theme.space[6],
          marginHorizontal: theme.space[4],
          padding: theme.space[4],
        }}
        testID={`${testID}-card`}
      >
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3], justifyContent: 'space-between' }}>
          <Pressable
            accessibilityLabel={`${name}${locale === 'ar' ? '، ' : ', '}${t('mosques.map.nearest', { distance })}`}
            accessibilityRole="button"
            onPress={onPress}
            style={{ flex: 1, gap: theme.space[1], justifyContent: 'center', minHeight: theme.size.touchTarget }}
            testID={testID}
          >
            <UiText variant="body">{name}</UiText>
            <UiText tone="muted" variant="subhead">
              {t('mosques.map.nearest', { distance })}
            </UiText>
          </Pressable>
          <Pressable
            accessibilityLabel={countLabel}
            accessibilityRole="button"
            onPress={onCountPress}
            style={{ justifyContent: 'center', minHeight: theme.size.touchTarget }}
            testID={`${testID}-count`}
          >
            <UiText tone="brand" variant="caption">
              {countLabel}
            </UiText>
          </Pressable>
        </View>
        {attribution !== '' ? (
          <UiText tone="muted" variant="caption">
            {attribution}
          </UiText>
        ) : null}
      </View>
    </View>
  );
}
