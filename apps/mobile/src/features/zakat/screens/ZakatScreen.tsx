import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { openUserDb } from '@/core/db/user/open';
import { useLocale } from '@/core/i18n';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { useWindowClass } from '@/core/layout/useWindowClass';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { useTheme } from '@/core/theme';
import { getHijriAdjustDays } from '@/features/hijri/data/adjustment';
import { BackButton, KeyboardAwareScrollView, Screen, ScreenHeader, UiText, V2Card } from '@/shared/ui';

import { ZakatAssetCard } from '../components/ZakatAssetCard';
import { ZakatGoldCard } from '../components/ZakatGoldCard';
import { ZakatHawlQuestion } from '../components/ZakatHawlQuestion';
import { ZakatMadhhabNotice } from '../components/ZakatMadhhabNotice';
import { ZakatMadhhabPicker } from '../components/ZakatMadhhabPicker';
import { ZakatNisabBar } from '../components/ZakatNisabBar';
import { ZakatResultBar } from '../components/ZakatResultBar';
import { readZakatReminderOn, ZakatSaveCard } from '../components/ZakatSaveCard';
import { ZakatSilverCard } from '../components/ZakatSilverCard';
import { ZakatSummary } from '../components/ZakatSummary';
import { computeZakat } from '../data/compute';
import { EMPTY_FORM, KARATS, buildInputs, type ZakatForm } from '../data/form';
import { DEFAULT_CURRENCY, MADHHAB_ORDER } from '../data/madhhab-view';
import { RULES } from '../data/rules';
import type { Karat, Madhhab } from '../data/types';
import { clearZakatDate, readZakatDate, saveZakatDate, type SavedZakatDate } from '../data/zakat-date-repository';
import { useZakatPrices } from '../hooks/useZakatPrices';
import { syncZakatReminder } from '../reminders/zakat-reminder-service';
import { cardTotals } from '../utils/card-totals';
import { currencyUnit, formatAmount } from '../utils/format-money';
import { gramPrices } from '../utils/gram-prices';
import { reportOncePerDay } from '@/features/rewards/recording/buffer';
import { METRIC_PREFIXES, metricId } from '@/features/rewards/data/metrics';

/** The saved madhhab, or null when none was picked yet (or the saved value is no longer one of the options). */
function savedMadhhab(): Madhhab | null {
  const saved = storage.getString(storageKeys.zakat.madhhab);
  return MADHHAB_ORDER.find((madhhab) => madhhab === saved) ?? null;
}

/**
 * The zakat calculator (screens/frames/redesign-v2/ZakatV2, ADR 0125). Composition only: the figures come from
 * computeZakat, the prices from useZakatPrices, the typed text is in state, and the madhhab and currency are remembered
 * on the phone. The summary is a side column on the expanded window.
 */
export function ZakatScreen() {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const insets = useScreenInsets();
  const expanded = useWindowClass() === 'expanded';
  const prices = useZakatPrices();
  const [madhhab, setMadhhab] = useState<Madhhab | null>(savedMadhhab);
  const [currency, setCurrency] = useState(() => storage.getString(storageKeys.zakat.currency) ?? DEFAULT_CURRENCY);
  const [form, setForm] = useState<ZakatForm>(EMPTY_FORM);
  const [focused, setFocused] = useState<string | null>(null);
  const [savedDate, setSavedDate] = useState<SavedZakatDate | null>(null);
  const [reminderOn, setReminderOn] = useState(readZakatReminderOn);

  const now = new Date();
  const inputs = useMemo(() => buildInputs(form), [form]);
  const result = madhhab === null ? null : computeZakat(inputs, madhhab, prices.prices, currency);
  const displayCurrency = result?.currency ?? currency;
  const hasResult = result !== null;
  useEffect(() => {
    if (hasResult) {
      reportOncePerDay(metricId(METRIC_PREFIXES.feature, 'zakat'));
    }
  }, [hasResult]);
  const gram = gramPrices(prices.prices, displayCurrency);
  const unit = currencyUnit(displayCurrency, locale);
  const money = (value: number) => `${formatAmount(value, locale)} ${unit}`;
  const rules = madhhab === null ? null : RULES[madhhab];
  // The figures on the cards show only once a madhhab is picked (zakat calculator §4).
  const shown = (value: number) => (madhhab === null ? null : money(value));
  const totals = cardTotals(form, rules, gram);

  const setField = (key: keyof ZakatForm) => (text: string) => setForm((current) => ({ ...current, [key]: text }));
  const setGold = (karat: Karat, text: string) => setForm((current) => ({ ...current, gold: { ...current.gold, [karat]: text } }));
  const setGoldWorn = (karat: Karat, worn: boolean) =>
    setForm((current) => ({ ...current, goldWorn: { ...current.goldWorn, [karat]: worn } }));

  const pickMadhhab = (next: Madhhab) => {
    setMadhhab(next);
    storage.set(storageKeys.zakat.madhhab, next);
  };
  // The currency is picked on its own sheet (/zakat-currency); re-read it whenever this screen is shown again.
  useFocusEffect(
    useCallback(() => {
      setCurrency(storage.getString(storageKeys.zakat.currency) ?? DEFAULT_CURRENCY);
    }, []),
  );

  useEffect(() => {
    void readZakatDate().then(setSavedDate);
  }, []);

  const handleSaveDate = async () => {
    await saveZakatDate(openUserDb().executor, new Date(), getHijriAdjustDays());
    storage.set(storageKeys.zakat.reminder, true);
    setReminderOn(true);
    await syncZakatReminder();
    setSavedDate(await readZakatDate());
  };

  const handleClearDate = () => {
    void (async () => {
      await clearZakatDate();
      await syncZakatReminder();
      setSavedDate(null);
    })();
  };

  const handleReminderChange = (on: boolean) => {
    storage.set(storageKeys.zakat.reminder, on);
    setReminderOn(on);
    void syncZakatReminder();
  };

  const cards = (
    <>
      <ZakatAssetCard
        fields={[{ id: 'cash', label: t('zakat.card.cash.hint'), value: form.cash }]}
        icon={{ ios: 'banknote', android: 'payments' }}
        onBlur={() => setFocused(null)}
        onChange={(_, text) => setField('cash')(text)}
        onFocus={() => setFocused('cash')}
        testID="zakat-cash"
        title={t('zakat.card.cash.title')}
        total={shown(totals.cash)}
        unit={unit}
      />
      <ZakatGoldCard
        note={madhhab === null ? undefined : t(`zakat.notice.${madhhab}.wornJewellery` as never)}
        onBlur={() => setFocused(null)}
        onFocus={setFocused}
        onGrams={setGold}
        onWorn={setGoldWorn}
        rows={KARATS.map((karat, index) => ({
          karat,
          grams: form.gold[karat],
          worn: form.goldWorn[karat],
          value: madhhab === null ? null : money(totals.goldRows[index] ?? 0),
        }))}
        total={madhhab === null ? null : money(totals.gold)}
      />
      <ZakatSilverCard
        grams={form.silver}
        note={madhhab === null ? undefined : t(`zakat.notice.${madhhab}.wornJewellery` as never)}
        onBlur={() => setFocused(null)}
        onFocus={setFocused}
        onGrams={setField('silver')}
        onWorn={(worn) => setForm((current) => ({ ...current, silverWorn: worn }))}
        total={shown(totals.silver)}
        worn={form.silverWorn}
      />
      <ZakatAssetCard
        fields={[
          { id: 'sharesTrading', label: t('zakat.card.shares.trading'), value: form.sharesTrading },
          { id: 'sharesLongTerm', label: t('zakat.card.shares.longTerm'), value: form.sharesLongTerm },
        ]}
        icon={{ ios: 'chart.line.uptrend.xyaxis', android: 'show_chart' }}
        note={t('zakat.card.shares.note')}
        onBlur={() => setFocused(null)}
        onChange={(id, text) => setField(id === 'sharesTrading' ? 'sharesTrading' : 'sharesLongTerm')(text)}
        onFocus={setFocused}
        testID="zakat-shares"
        title={t('zakat.card.shares.title')}
        total={shown(totals.shares)}
        unit={unit}
      />
      <ZakatAssetCard
        fields={[{ id: 'tradeProperty', label: t('zakat.card.property.hint'), value: form.tradeProperty }]}
        icon={{ ios: 'house', android: 'home' }}
        onBlur={() => setFocused(null)}
        onChange={(_, text) => setField('tradeProperty')(text)}
        onFocus={setFocused}
        testID="zakat-property"
        title={t('zakat.card.property.title')}
        total={shown(totals.property)}
        unit={unit}
      />
      <ZakatAssetCard
        fields={[{ id: 'tradeGoods', label: t('zakat.card.goods.hint'), value: form.tradeGoods }]}
        icon={{ ios: 'shippingbox', android: 'inventory_2' }}
        onBlur={() => setFocused(null)}
        onChange={(_, text) => setField('tradeGoods')(text)}
        onFocus={setFocused}
        testID="zakat-goods"
        title={t('zakat.card.goods.title')}
        total={shown(totals.goods)}
        trader={
          rules?.tradeGoods === 'byTraderKind'
            ? { value: form.traderKind, onChange: (traderKind) => setForm((current) => ({ ...current, traderKind })) }
            : undefined
        }
        unit={unit}
      />
      <ZakatAssetCard
        fields={[
          { id: 'owedExpected', label: t('zakat.card.owed.expected'), value: form.owedExpected },
          { id: 'owedInsolvent', label: t('zakat.card.owed.insolvent'), value: form.owedInsolvent },
          { id: 'owedDenied', label: t('zakat.card.owed.denied'), value: form.owedDenied },
        ]}
        icon={{ ios: 'checkmark.circle', android: 'check_circle' }}
        onBlur={() => setFocused(null)}
        onChange={(id, text) => setField(id as 'owedExpected' | 'owedInsolvent' | 'owedDenied')(text)}
        onFocus={setFocused}
        testID="zakat-owed"
        title={t('zakat.card.owed.title')}
        total={shown(totals.owed)}
        unit={unit}
      />
      <ZakatAssetCard
        fields={[
          { id: 'debtsDueThisYear', label: t('zakat.card.debts.dueYear'), value: form.debtsDueThisYear },
          { id: 'debtsDeferred', label: t('zakat.card.debts.deferred'), value: form.debtsDeferred },
        ]}
        icon={{ ios: 'doc.text', android: 'receipt_long' }}
        onBlur={() => setFocused(null)}
        onChange={(id, text) => setField(id as 'debtsDueThisYear' | 'debtsDeferred')(text)}
        onFocus={setFocused}
        testID="zakat-debts"
        title={t('zakat.card.debts.title')}
        total={shown(totals.debts)}
        unit={unit}
      />
    </>
  );

  const left = (
    <View style={{ gap: 14 }}>
      <ZakatMadhhabPicker onChange={pickMadhhab} value={madhhab} />
      {madhhab === null ? null : <ZakatMadhhabNotice madhhab={madhhab} />}
      {madhhab === null ? null : (
        <V2Card style={{ gap: 10 }} testID="zakat-nisab-card">
          <ZakatNisabBar
            madhhab={madhhab}
            amount={result?.nisab?.amount ?? null}
            basis={result?.nisab?.basis ?? 'gold'}
            currency={currency}
            displayCurrency={displayCurrency}
            currencyFallback={result?.currencyFallback ?? false}
            fetchedAt={prices.prices?.fetchedAt ?? null}
            grams={rules?.nisabGrams[result?.nisab?.basis ?? 'gold'] ?? 0}
            now={now}
            offline={prices.offline}
            onOpenCurrency={() => router.push('/zakat-currency' as Href)}
            onRetry={() => void prices.refresh()}
            status={prices.status}
          />
        </V2Card>
      )}
      {cards}
      {madhhab === null ? null : <ZakatHawlQuestion madhhab={madhhab} onChange={(complete) => setForm((c) => ({ ...c, hawlComplete: complete }))} value={form.hawlComplete} />}
      {madhhab === null ? null : (
        <ZakatSaveCard
          hawlComplete={form.hawlComplete}
          onClear={handleClearDate}
          onReminderChange={handleReminderChange}
          onSave={handleSaveDate}
          reminderOn={reminderOn}
          saved={savedDate}
        />
      )}
      {madhhab === null ? (
        <UiText tone="muted" variant="caption">
          {t('zakat.pickFirst')}
        </UiText>
      ) : null}
      {expanded ? null : (
        madhhab === null || result === null ? null : <ZakatSummary hawlComplete={form.hawlComplete} madhhab={madhhab} result={result} />
      )}
    </View>
  );

  return (
    <Screen accessibilityLabel={t('zakat.title')} testID="zakat-screen">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <KeyboardAwareScrollView
          contentContainerStyle={{
            gap: 14,
            padding: theme.space[4],
            // Screen keeps the top and sides; the stack route has no tab bar, so the last cards clear the home indicator and nav bar.
            paddingBottom: insets.bottom + theme.space[6],
          }}
          style={{ flex: 1 }}
          testID="zakat-scroll"
        >
          <ScreenHeader
            hint={t('zakat.subtitle')}
            leading={<BackButton onPress={() => router.back()} />}
            testID="zakat-header"
            title={t('zakat.title')}
          />
          {expanded ? (
            <View style={{ flexDirection: 'row', gap: 16 }}>
              <View style={{ flex: 1, minWidth: 0 }}>{left}</View>
              <View style={{ width: 340 }}>
                {madhhab === null || result === null ? null : (
                  <ZakatSummary hawlComplete={form.hawlComplete} madhhab={madhhab} result={result} />
                )}
              </View>
            </View>
          ) : (
            left
          )}
        </KeyboardAwareScrollView>
        {madhhab !== null && result !== null ? (
          // Kept mounted while focus moves between fields; only its visibility changes.
          <ZakatResultBar
            bottomInset={insets.bottom}
            due={money(form.hawlComplete === true ? result.dueNow : result.expectedAtHawl)}
            dueLabel={t(form.hawlComplete === true ? 'zakat.summary.dueNow' : 'zakat.summary.expected')}
            hidden={focused === null}
            testID="zakat-result-bar"
            zakatable={money(result.zakatable)}
            zakatableLabel={t('zakat.summary.zakatable')}
          />
        ) : null}
      </KeyboardAvoidingView>
    </Screen>
  );
}
