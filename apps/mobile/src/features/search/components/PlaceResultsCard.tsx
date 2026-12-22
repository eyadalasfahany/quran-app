import { useTranslation } from 'react-i18next';
import { Fragment } from 'react';
import { Pressable, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { chapterDisplayName } from '@/features/reader/data/chapters';
import { Card, Divider, UiText } from '@/shared/ui';

import type { PlaceResult } from '../searchQuran';

/** The number's divisions («سورة ٥», «الجزء ٥», «الحزب ٥», «الربع ٥») as one card of rows, each opening its first ayah. */
export function PlaceResultsCard({
  places,
  onPress,
}: {
  places: PlaceResult[];
  onPress: (place: PlaceResult) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();

  return (
    <Card padding={1} radius="lg" style={{ overflow: 'hidden', padding: 0 }}>
      {places.map((place, index) => {
        const { chapter, verse } = place;
        const title =
          place.place === 'surah'
            ? t('reader.surahTitle', { name: chapterDisplayName(chapter, locale) })
            : place.place === 'juz'
              ? t('search.place.juz', { n: formatNumber(place.n, locale) })
              : place.place === 'hizb'
                ? t('search.place.hizb', { n: formatNumber(place.n, locale) })
                : t('search.place.rub', { n: formatNumber(place.n, locale) });
        const hint =
          place.place === 'surah'
            ? t('search.placePage', { page: formatNumber(chapter.pageStart, locale) })
            : t('search.placeStart', {
                surah: chapterDisplayName(chapter, locale),
                ayah: formatNumber(verse.verseNumber, locale),
                page: formatNumber(verse.page, locale),
              });

        return (
          <Fragment key={`${place.place}-${place.n}`}>
            {index > 0 ? <Divider /> : null}
            <Pressable
              accessibilityLabel={t('common.a11yPair', { label: title, title: hint })}
              accessibilityRole="button"
              onPress={() => onPress(place)}
              style={({ pressed }) => ({
                alignItems: 'center',
                flexDirection: 'row',
                gap: theme.space[2],
                justifyContent: 'space-between',
                minHeight: 52,
                opacity: pressed ? theme.opacity.pressed : 1,
                paddingHorizontal: theme.space[3],
              })}
              testID={`search-place-${place.place}`}
            >
              <UiText variant="body" weight={600}>
                {title}
              </UiText>
              <View style={{ flexShrink: 1 }}>
                <UiText tone="muted" variant="label">
                  {hint}
                </UiText>
              </View>
            </Pressable>
          </Fragment>
        );
      })}
    </Card>
  );
}
