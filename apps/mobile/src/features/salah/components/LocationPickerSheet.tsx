import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { ModalSheet } from '@/features/reader/components/ModalSheet';
import { Icon, type IconName, SearchField, SheetHeader, UiText } from '@/shared/ui';

import { searchCities, type City } from '../data/cities';

const LOCATE: IconName = { ios: 'location', android: 'my_location' };
const CHECK: IconName = { ios: 'checkmark', android: 'check' };

/**
 * The location sheet behind the header's map-pin button: switch back to automatic GPS or
 * search the bundled gazetteer for a manual city (ADR 0030 D5). The app's sheet (ADR 0139):
 * the search field stays above the cities, and typing lifts the sheet to full.
 */
export function LocationPickerSheet({
  visible,
  source,
  cityId,
  permissionDenied,
  onClose,
  onSelectAuto,
  onSelectCity,
  testID = 'salah-location-sheet',
}: {
  visible: boolean;
  source: 'auto' | 'manual';
  cityId?: string;
  /** Show the guidance note when the system permission was denied. */
  permissionDenied?: boolean;
  onClose: () => void;
  onSelectAuto: () => void;
  onSelectCity: (city: City) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const [query, setQuery] = useState('');

  const results = useMemo(() => searchCities(query), [query]);

  return (
    <ModalSheet
      header={({ close }) => (
        <>
          <SheetHeader closeLabel={t('salah.location.close')} closeTone="track" onClose={close} testID={`${testID}-header`} title={t('salah.location.title')} />
          <Pressable
            accessibilityLabel={t('salah.location.auto')}
            accessibilityRole="button"
            accessibilityState={{ selected: source === 'auto' }}
            onPress={onSelectAuto}
            style={({ pressed }) => ({
              alignItems: 'center',
              backgroundColor: pressed ? theme.colors.glassSelected : 'transparent',
              borderRadius: theme.radius.md,
              flexDirection: 'row',
              gap: theme.space[3],
              paddingVertical: theme.space[2],
            })}
            testID={`${testID}-auto`}
          >
            <Icon color={theme.colors.brand} name={LOCATE} />
            <View style={{ flex: 1, gap: 2 }}>
              <UiText variant="headline">{t('salah.location.auto')}</UiText>
              <UiText tone="muted" variant="caption">
                {t('salah.location.autoHint')}
              </UiText>
            </View>
            {source === 'auto' ? <Icon color={theme.colors.brand} name={CHECK} testID={`${testID}-auto-check`} /> : null}
          </Pressable>
          {permissionDenied ? (
            <UiText testID={`${testID}-denied`} tone="danger" variant="caption">
              {t('salah.location.permissionDenied')}
            </UiText>
          ) : null}
          <SearchField
            onChangeText={setQuery}
            onSubmit={() => undefined}
            placeholder={t('salah.location.searchPlaceholder')}
            testID={`${testID}-search`}
            value={query}
          />
        </>
      )}
      onClose={onClose}
      surface="surfacePage"
      testID={testID}
      visible={visible}
    >
      <View testID={`${testID}-results`}>
        {results.map((city) => {
          const selected = source === 'manual' && city.id === cityId;
          const country = locale === 'ar' ? city.country_ar : city.country_en;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              key={city.id}
              onPress={() => onSelectCity(city)}
              style={({ pressed }) => ({
                alignItems: 'center',
                backgroundColor: pressed ? theme.colors.glassSelected : 'transparent',
                borderRadius: theme.radius.md,
                flexDirection: 'row',
                gap: theme.space[3],
                minHeight: theme.size.touchTarget,
              })}
              testID={`${testID}-city-${city.id}`}
            >
              <UiText style={{ flex: 1 }} variant="body">
                {locale === 'ar' ? city.ar : city.en}
              </UiText>
              {country ? (
                <UiText tone="muted" variant="caption">
                  {country}
                </UiText>
              ) : null}
              {selected ? <Icon color={theme.colors.brand} name={CHECK} testID={`${testID}-city-${city.id}-check`} /> : null}
            </Pressable>
          );
        })}
        {query.length > 0 && results.length === 0 ? (
          <UiText style={{ paddingVertical: theme.space[3] }} testID={`${testID}-empty`} tone="muted" variant="subhead">
            {t('salah.location.noResults')}
          </UiText>
        ) : null}
      </View>
    </ModalSheet>
  );
}
