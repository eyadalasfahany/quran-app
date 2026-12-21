import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { storage, storageKeys } from '@/core/storage/mmkv';
import { useTheme } from '@/core/theme';
import { SheetHeader } from '@/shared/ui';
import { SheetFrame } from '@/features/reader/components/SheetFrame';
import { SheetHost } from '@/features/reader/components/SheetHost';
import { SheetScrollView } from '@/features/reader/components/SheetScrollView';
import { useSheet } from '@/features/reader/components/sheet-context';

import { ZakatCurrencyRow } from '../components/ZakatCurrencyRow';
import { CURRENCIES, DEFAULT_CURRENCY } from '../data/madhhab-view';

/** The currency picker sheet (the `/zakat-currency` route). Picking a currency saves it and goes back. */
export function ZakatCurrencyScreen() {
  return (
    <SheetHost testID="zakat-currency-sheet">
      <ZakatCurrencyCard />
    </SheetHost>
  );
}

/** The sheet's content; it reads the sheet context, so it sits inside SheetHost. */
function ZakatCurrencyCard() {
  const { t } = useTranslation();
  const theme = useTheme();
  const sheet = useSheet();
  const selected = storage.getString(storageKeys.zakat.currency) ?? DEFAULT_CURRENCY;

  return (
    <SheetFrame testID="zakat-currency-frame">
      <View style={{ flex: 1, gap: theme.space[4], paddingHorizontal: theme.space[4] }}>
        <SheetHeader
          closeLabel={t('zakat.currency.close')}
          onClose={() => sheet?.close()}
          size="large"
          testID="zakat-currency-header"
          title={t('zakat.currency.title')}
        />
        <SheetScrollView>
          <View accessibilityLabel={t('zakat.currency.title')} accessibilityRole="radiogroup" testID="zakat-currency-group" style={{ gap: theme.space[2], paddingBottom: theme.space[8] }}>
            {CURRENCIES.map((code) => (
              <ZakatCurrencyRow code={code} key={code} selected={code === selected} />
            ))}
          </View>
        </SheetScrollView>
      </View>
    </SheetFrame>
  );
}
