import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { WIDE_COLUMN_MAX_WIDTH } from '@/core/layout/ContentColumn';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { formatNumber, useLocale } from '@/core/i18n';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { goBackOr, MENU_TAB } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import {
  BackButton,
  KeyboardAvoider,
  KeyboardAwareScrollView,
  Screen,
  ScreenHeader,
  UiText,
} from '@/shared/ui';

import { ZakatFitrFoodCard } from '../components/ZakatFitrFoodCard';
import { ZakatFitrNotice } from '../components/ZakatFitrNotice';
import { ZakatFitrPeopleCard } from '../components/ZakatFitrPeopleCard';
import { ZakatFitrSummary } from '../components/ZakatFitrSummary';
import { ZakatFitrValueCard } from '../components/ZakatFitrValueCard';
import { ZakatFitrWhenCard } from '../components/ZakatFitrWhenCard';
import { ZakatMadhhabPicker } from '../components/ZakatMadhhabPicker';
import { computeFitr, FITR_RULES, type FitrFood } from '../data/fitr';
import { announcedFitrValue, readFitrValue, saveFitrValue } from '../data/fitr-value';
import { DEFAULT_CURRENCY } from '../data/madhhab-view';
import { readSavedMadhhab } from '../data/saved-madhhab';
import type { Madhhab } from '../data/types';
import { parseAmount } from '../utils/parse-amount';

/**
 * Zakat al-Fitr (ADR 0151). Composition only: the figures come from computeFitr, the madhhab, currency
 * and typed value are remembered on the phone, and the people and food are kept for this visit only. One scrolling column on every
 * window, capped at WIDE_COLUMN_MAX_WIDTH, the same shell as the money calculator.
 */
export function ZakatFitrScreen() {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const insets = useScreenInsets();
  const [madhhab, setMadhhab] = useState<Madhhab | null>(readSavedMadhhab);
  const [currency, setCurrency] = useState(() => storage.getString(storageKeys.zakat.currency) ?? DEFAULT_CURRENCY);
  const [people, setPeople] = useState(1);
  const [food, setFood] = useState<FitrFood>('wheat');
  // null until the user types a value; the announced one shows meanwhile.
  const [typedValue, setTypedValue] = useState(() => readFitrValue(currency));
  const announced = madhhab === null ? null : announcedFitrValue(currency, madhhab, food);
  const value = typedValue ?? (announced === null ? '' : formatNumber(announced, locale));

  const result = useMemo(
    () => (madhhab === null ? null : computeFitr({ madhhab, people, food, valuePerPerson: parseAmount(value) })),
    [madhhab, people, food, value],
  );

  const pickMadhhab = (next: Madhhab) => {
    setMadhhab(next);
    storage.set(storageKeys.zakat.madhhab, next);
  };
  const changeValue = (text: string) => {
    setTypedValue(text);
    saveFitrValue(currency, text);
  };
  // The currency is picked on its own sheet (/zakat-currency); re-read it whenever this screen is shown again.
  useFocusEffect(
    useCallback(() => {
      const next = storage.getString(storageKeys.zakat.currency) ?? DEFAULT_CURRENCY;
      setCurrency(next);
      setTypedValue(readFitrValue(next));
    }, []),
  );

  const content = (
    <View style={{ gap: 14 }}>
      <ZakatMadhhabPicker onChange={pickMadhhab} value={madhhab} />
      {madhhab === null ? (
        <UiText tone="muted" variant="caption">
          {t('zakatFitr.pickFirst')}
        </UiText>
      ) : (
        <>
          <ZakatFitrNotice madhhab={madhhab} />
          <ZakatFitrPeopleCard madhhab={madhhab} onChange={setPeople} people={people} />
          <ZakatFitrFoodCard food={food} madhhab={madhhab} onChange={setFood} />
          {FITR_RULES[madhhab].valueAllowed ? (
            <ZakatFitrValueCard
              currency={currency}
              isAnnounced={typedValue === null && announced !== null}
              onChangeText={changeValue}
              onOpenCurrency={() => router.push('/zakat-currency' as Href)}
              value={value}
            />
          ) : null}
          <ZakatFitrWhenCard madhhab={madhhab} />
          {result === null ? null : (
            <ZakatFitrSummary currency={currency} food={food} madhhab={madhhab} people={people} result={result} />
          )}
        </>
      )}
    </View>
  );

  return (
    <Screen accessibilityLabel={t('zakatFitr.title')} testID="zakat-fitr-screen">
      <KeyboardAvoider style={{ flex: 1 }}>
        <KeyboardAwareScrollView
          contentContainerStyle={{
            padding: theme.space[4],
            // Screen keeps the top and sides; the stack route has no tab bar, so the last cards clear the home indicator and nav bar.
            paddingBottom: insets.bottom + theme.space[6],
          }}
          style={{ flex: 1 }}
          testID="zakat-fitr-scroll"
        >
          <View style={{ alignSelf: 'center', gap: 14, maxWidth: WIDE_COLUMN_MAX_WIDTH, width: '100%' }}>
            <ScreenHeader
              hint={t('zakatFitr.subtitle')}
              leading={<BackButton onPress={() => goBackOr(MENU_TAB)} />}
              testID="zakat-fitr-header"
              title={t('zakatFitr.title')}
            />
            {content}
          </View>
        </KeyboardAwareScrollView>
      </KeyboardAvoider>
    </Screen>
  );
}
