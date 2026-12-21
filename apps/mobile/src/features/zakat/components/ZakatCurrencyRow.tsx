import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { storage, storageKeys } from '@/core/storage/mmkv';
import { OnboardingRadioCard } from '@/shared/ui';

/**
 * One currency in the picker, a radio card with its check mark when chosen. Picking it saves the code and goes back to
 * the calculator.
 */
export function ZakatCurrencyRow({ code, selected }: { code: string; selected: boolean }) {
  const { t } = useTranslation();
  const name = `${t(`zakat.currency.names.${code}` as never)} · ${code}`;

  return (
    <OnboardingRadioCard
      onPress={() => {
        storage.set(storageKeys.zakat.currency, code);
        router.back();
      }}
      selected={selected}
      testID={`zakat-currency-${code}`}
      title={name}
    />
  );
}
