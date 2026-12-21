# Zakat calculator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A four-madhhab zakat calculator in the app, using a server-fetched gold and silver price, plus a saved Hijri zakat date with a yearly reminder.

**Architecture:** The API fetches metal prices and FX rates on a schedule, keeps the latest snapshot in MySQL, and serves it at `GET /api/v1/zakat/prices`. The app caches the last snapshot in MMKV. It calculates on the phone with a pure function over a fixed, cited rules table built into the app. The saved zakat date is a local-only `user.db` row that drives a local notification.

**Tech Stack:**
- API: Laravel 13, PHP 8.5, Pest.
- App: Expo SDK 58, TypeScript, drizzle (`user.db`), MMKV, expo-notifications, Jest with React Native Testing Library.
- No new packages.

**Spec:** `docs/plans/zakat-calculator.md` (approved 21 Dec 2026). Read it before any task.

## Global Constraints

- The app calls only our API. The price provider key lives only in the `apps/api` env (non-negotiable #2, #8).
- Every ruling value and notice comes from the named books, with a citation shown:
  - **Main:** al-Zuhayli, *al-Fiqh al-Islami wa Adillatuh*, Dar al-Fikr, 10 volumes, 4th edition.
  - **Fallback, classical rulings:** al-Jaziri, *al-Fiqh 'ala al-Madhahib al-Arba'a*.
  - **Fallback, modern assets:** al-Qaradawi, *Fiqh al-Zakah*.
  - **None of the three settles it:** the value is `'unsettled'`. Never fill a gap from reasoning.
- The zakat rate is 2.5%. The nisab is 85 g of pure gold and 595 g of silver, unless the book gives another figure for a madhhab.
- EGP is the default currency. Currency list: EGP, SAR, AED, KWD, QAR, BHD, OMR, JOD, USD, EUR, GBP, TRY, MYR, IDR, PKR (trimmed to what the provider supports).
- Inputs are never stored. Only the Hijri zakat date is stored, in `user.db`, local-only (ADR 0027): no outbox, no sync columns.
- No pay, donate or charity link anywhere.
- UI uses redesign v2 (ADR 0116): frames in `screens/frames/redesign-v2/`, app components built on `src/shared/ui/V2*`.
- Layout follows `useWindowClass()` only. Every string goes in `ar.json` and `en.json` under the top-level key `zakat`.
- One component per file, each with a colocated `*.test.tsx` covering render, props, interaction, RTL and its accessibility role and label. The screen only composes components.
- Claude does not commit. Each task ends with "stop for review" instead of a commit.
- Jest runs one at a time, scoped, with `--maxWorkers=2`.

## Review Focus

1. **Arabic-Indic digits and separators typed into amount fields** («١٢٫٥», «١٬٠٠٠», "1,000"): parsed to the right number, never NaN or 0. Test lives in Task 6 (`parseAmount`).
2. **Debts larger than assets:** zakatable wealth is clamped at 0 and the zakat due is 0, never negative. Test lives in Task 4.
3. **The picked currency is missing from the snapshot's rates:** the app falls back to USD with a visible note, without crashing. Tests live in Tasks 4 and 6.
4. **The zakat date falls on Hijri day 30, which next year's month may not have:** the reminder lands on the last day of that month. Test lives in Task 7.
5. **The price is older than 24 h, or the device clock is behind `fetched_at`:** the stale note shows when the price is over 24 h old, and no negative age is shown. Test lives in Task 6 (`priceAge`).

---

### Task 0: Rulings research, price provider, ADR 0125 (Opus subagent, no code)

**Files:**
- Create: `docs/plans/zakat-calculator-rulings.md`
- Create: `docs/adr/0125-zakat-calculator.md`
- Modify: `docs/content-plan.md` (provider licence row)

**Interfaces:**
- Produces: a rulings table that Task 4 copies into `rules.ts`.
  - One row per madhhab × rule, for madhhabs `hanafi | maliki | shafii | hanbali` and the `RuleId`s in Task 4.
  - Columns: value (from the allowed values in Task 4), book, volume, page, and a short quoted line in Arabic.
  - A notice draft for each madhhab, Arabic and English, at most 5 bullets.
- Produces: the provider name, its base URL, its endpoint for XAU and XAG with FX, its request cap, and its display terms.

- [ ] **Step 1:** Run this as an Opus subagent (`model: opus`), per the fiqh-labelling rule. It researches each of the 8 rules for each madhhab in al-Zuhayli, falling back to the two other books as the Global Constraints say. Every row carries its citation. A gap with no source is written `unsettled`.
- [ ] **Step 2:** Compare the free tiers of metals.dev, GoldAPI and MetalpriceAPI against the spec's criteria. Pick one and record it. If none allows display in a free app, **stop and ask the developer**.
- [ ] **Step 3:** Write ADR 0125. It records:
  - the #6 exception (developer, 21 Dec 2026: no reviewer)
  - the three books, and every rule filled from a fallback book or left unsettled
  - the provider and its server-only host
  - date-only storage
- [ ] **Step 4:** Stop for review. The developer reads the rulings file before Task 4 starts.

---

### Task 1: Metal price provider client (API)

**Files:**
- Create: `apps/api/app/Integrations/MetalPrices/MetalPricesConfig.php`, `MetalPricesClient.php`, `MetalPricesServiceProvider.php`, `MetalPricesException.php`
- Modify: `apps/api/config/services.php` (add `'metal_prices' => [base_url, key, timeout_seconds]` from env), `apps/api/bootstrap/providers.php`, `apps/api/.env.example`
- Test: `apps/api/tests/Unit/Zakat/MetalPricesClientTest.php`, fixture `apps/api/tests/Fixtures/zakat/provider-latest.json`

**Interfaces:**
- **Provider (Task 0, 21 Dec 2026): metals.dev.** It makes one call: `GET https://api.metals.dev/v1/latest?api_key=KEY&currency=USD&unit=g`, which returns `metals.gold`, `metals.silver` (USD per gram) and `currencies.<CODE>`.
  - **Confirmed with a live call (21 Dec 2026):** `currencies.<CODE>` is **USD per one unit** of that currency (SAR 0.2666666667 = 1/3.75, EGP 0.0185354506). Store `usd_rates[CODE] = 1 / currencies[CODE]`, which is units per USD (EGP ≈ 53.95). All 15 listed currencies are present.
  - The response also carries `timestamps.metal` and `timestamps.currency`, the provider's quote times.
  - The env key name is `METAL_PRICES_KEY` (already set locally by the developer). Add it to `.env.example` with an empty value.
  - The terms allow showing the rates in mobile apps with no attribution. Reselling and competing APIs are banned.
- Produces: `MetalPricesClient::latest(): MetalPriceQuote`.
  - `MetalPriceQuote` is a readonly DTO in `app/Integrations/MetalPrices/` (integrations never import domains, ArchitectureTest): `float $goldUsdPerGram, float $silverUsdPerGram, array<string,float> $usdRates, CarbonImmutable $quotedAt`.
  - It throws `MetalPricesException` on non-2xx, timeout, or missing XAU/XAG.
- Copy the Dorar pattern: a `final readonly` config with `fromConfig()` and `isAvailable()`, and the key marked `#[\SensitiveParameter]`.

- [ ] **Step 1:** Write tests with `Http::fake`:
  - The fixture maps to grams. Assert the per-gram values to 4 decimals, and assert the rate is inverted so that `usd_rates['EGP']` is units per USD.
  - A 500 response throws `MetalPricesException`.
  - A response missing XAU throws.
  - The key never appears in the exception message.
- [ ] **Step 2:** Run `cd apps/api && ./vendor/bin/pest tests/Unit/Zakat`. Expected: FAIL (class missing).
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Stop for review.

---

### Task 2: Price snapshot, schedule and endpoint (API)

**Files:**
- Create: `apps/api/database/migrations/2026_12_21_100000_create_zakat_price_snapshots_table.php` with these columns:
  - `id`
  - `gold_usd_per_gram` `decimal(14,6)`
  - `silver_usd_per_gram` `decimal(14,6)`
  - `usd_rates` `json`
  - `fetched_at` `timestamp`, indexed
  - timestamps
- Create in `apps/api/app/Domains/Zakat/`:
  - `ZakatServiceProvider.php` and `routes.php`
  - `Models/ZakatPriceSnapshot.php`
  - `Console/RefreshZakatPricesCommand.php` (`zakat:refresh-prices`)
  - `Http/Controllers/ZakatPricesController.php` (invokable)
  - `Http/Resources/ZakatPricesResource.php`
- Modify: `apps/api/bootstrap/providers.php`
- Test: `apps/api/tests/Feature/Zakat/RefreshZakatPricesTest.php`, `ZakatPricesTest.php`
- Contract: `packages/api-contract/openapi.json`, `src/schema.d.ts`, plus `src/index.ts` alias `export type ZakatPrices = components['schemas']['ZakatPricesResource']`

**Interfaces:**
- Consumes: `MetalPricesClient::latest()` from Task 1.
- Produces: `GET /api/v1/zakat/prices` (route name `v1.zakat.prices`, middleware `throttle:content`).
  - `200` returns `{ fetched_at: ISO-8601, gold_usd_per_gram: number, silver_usd_per_gram: number, usd_rates: { [code]: number } }`, limited to the currency list.
  - `204` when no snapshot exists yet.
- The schedule goes in `ZakatServiceProvider::boot()` via `callAfterResolving(Schedule::class, ...)`: `zakat:refresh-prices`, **every 8 hours** (`->cron('0 */8 * * *')`, 90 calls a month against metals.dev's 100 free), `->withoutOverlapping()->onOneServer()`.
- The command inserts one row on success and prunes rows older than 30 days. On `MetalPricesException` it logs a warning, leaves the data unchanged, and exits 0.

- [ ] **Step 1:** Write the feature tests:
  - `204` with an empty table.
  - `200` returns the newest snapshot's exact JSON.
  - The rates include only listed currencies.
  - The command stores a row from `Http::fake`.
  - The command with a provider 500 keeps the previous row and exits 0.
  - Rows older than 30 days are pruned.
- [ ] **Step 2:** Run `./vendor/bin/pest tests/Feature/Zakat`. Expected: FAIL.
- [ ] **Step 3:** Implement, following the Mosques domain layout (provider registers routes, commands and schedule).
- [ ] **Step 4:** Run `composer qa`. Expected: pint, phpstan and pest all pass.
- [ ] **Step 5:** Run `npm run generate -w @quran/api-contract`. Expected: `openapi.json` contains `/zakat/prices`.
- [ ] **Step 6:** Stop for review.

---

### Task 3: Frames, redesign v2 (before any app UI)

**Files:**
- Create in `screens/frames/redesign-v2/`:
  - `ZakatV2.html` (light, Hanafi picked, notice, cards, summary)
  - `ZakatV2Dark.html`
  - `ZakatV2BelowNisab.html`
  - `ZakatV2NoPrice.html` (offline, never fetched)
  - `ZakatV2PickMadhhab.html` (first open, nothing picked)
  - `ZakatV2HawlNotYet.html` (hawl answered "no": the figure is expected, with an offer to save the start date)
  - `ZakatV2Saved.html` (saved date, reminder toggle)
  - `ZakatV2Expanded.html` (summary as a side column)
  - `MenuZakatV2.html` (Menu with the new card)
- Modify: `screens/index.html` (one `gx-fig` per frame, caption «Approved by the developer, 21 Dec 2026»)

- [ ] **Step 1:** Copy a sibling v2 frame (for example `SibhaV2LabelSheet.html`). Use only the components and tokens in `screens/screens.css`, and no inline images. Show the "due later" and "unsettled" lines in `ZakatV2.html`, with sample citations.
- [ ] **Step 2:** Run `python3 design/screens/scripts/build.py && python3 design/scripts/build_reference.py`. Expected: the frame count grows by 9, with no new "damaged" warning.
- [ ] **Step 3:** Stop for review. Hand over `design/<stack>/ZakatV2/index.html?theme=both&dir=rtl&sizes=compact%2Cexpanded`.

---

### Task 4: Rules table and `computeZakat` (app, pure)

**Files:**
- Create: `apps/mobile/src/features/zakat/data/types.ts`, `rules.ts`, `compute.ts`
- Test: `apps/mobile/src/features/zakat/data/compute.test.ts`, `rules.test.ts`

**Interfaces:**
- Consumes: the Task 0 rulings file (values and citations, copied exactly).
- Produces, in `types.ts`:

```ts
export type Madhhab = 'egypt' | 'hanafi' | 'maliki' | 'shafii' | 'hanbali';   // 'egypt' = Dar al-Ifta al-Misriyya, first in the picker
export type RuleId = 'nisabBasis' | 'combineGoldSilver' | 'wornJewellery' | 'purity' | 'debtDeduction'
  | 'deductDeferredDebts' | 'owedExpected' | 'owedInsolvent' | 'owedDenied' | 'sharesLongTerm' | 'tradeGoods' | 'tradeProperty';
export type Citation =
  | { book: 'zuhayli' | 'jaziri' | 'qaradawi'; volume: number; page: number }
  | { book: 'daralifta'; fatwa: number; url: string };
export type MadhhabRules = {
  nisabBasis: 'gold' | 'silver' | 'lower' | 'unsettled';   // cash and trade wealth
  combineGoldSilver: boolean | 'unsettled';
  wornJewellery: 'counts' | 'exempt' | 'unsettled';
  purity: 'pureMetal' | 'fullWeightIfMostlyGold' | 'unsettled';  // Hanafi «غالب الذهب ذهب»: 21k/18k at full weight
  debtDeduction: 'all' | 'none' | 'cashOnly' | 'unsettled';
  deductDeferredDebts: boolean | 'unsettled';
  owedExpected: 'now' | 'later' | 'unsettled';
  owedInsolvent: 'now' | 'later' | 'none' | 'unsettled';   // debtor admits, cannot pay
  owedDenied: 'now' | 'later' | 'none' | 'unsettled';      // debtor denies, no proof
  owedLaterYears: 'one' | 'all';                           // Maliki: one year on receipt
  sharesLongTerm: 'marketValue' | 'later' | 'exempt' | 'unsettled';
  tradeGoods: 'now' | 'byTraderKind' | 'unsettled';
  tradeProperty: 'now' | 'later' | 'byTraderKind' | 'unsettled';
  nisabGrams: { gold: number; silver: number | null };   // null = unsettled
  citations: Record<RuleId, Citation>;
};
export type Karat = 24 | 21 | 18;
export type ZakatInputs = {
  cash: number;
  gold: { karat: Karat; grams: number; worn: boolean }[];
  silver: { grams: number; worn: boolean }[];
  sharesTrading: number; sharesLongTerm: number;
  tradeProperty: number; tradeGoods: number; traderKind: 'active' | 'holding';
  owedExpected: number; owedInsolvent: number; owedDenied: number;
  debtsDueThisYear: number; debtsDeferred: number;
  hawlComplete: boolean | null;   // null = not answered
};
export type PriceSnapshot = { fetchedAt: string; goldUsdPerGram: number; silverUsdPerGram: number; usdRates: Record<string, number> };
export type LineItem = { input: keyof ZakatInputs; amount: number; rule: RuleId; years?: 'one' | 'all' };
export type ZakatResult = {
  currency: string;            // may be 'USD' if the picked one has no rate
  currencyFallback: boolean;
  totalAssets: number; deducted: number; zakatable: number;
  nisab: { basis: 'gold' | 'silver'; amount: number } | null;   // null when no price
  reachesNisab: boolean | null;
  dueNow: number;                // 0 unless hawlComplete === true
  expectedAtHawl: number;       // the same figure while hawlComplete !== true
  dueLater: LineItem[];        // shown, not added to dueNow
  unsettled: LineItem[];       // shown, not added
  excluded: LineItem[];        // no zakat on these under this rule set (shown with citation)
};
```

- Produces: `RULES: Record<Madhhab, MadhhabRules>` in `rules.ts`, and `computeZakat(inputs: ZakatInputs, madhhab: Madhhab, prices: PriceSnapshot | null, currency: string): ZakatResult` in `compute.ts`.
- The rate is `ZAKAT_RATE = 0.025`. Gold grams are converted with `grams × karat / 24` under `purity: 'pureMetal'`, and at full weight under `fullWeightIfMostlyGold` (karat ≥ 13). A per-gram price in the currency is `usdPerGram × usdRates[currency]`.
- Amounts are not rounded inside the function. Rounding happens only at display.

- [ ] **Step 1:** Write `rules.test.ts`:
  - Every madhhab has every `RuleId` citation.
  - Every value is one of the allowed literals.
  - A snapshot of `RULES` against the rulings file values.
- [ ] **Step 2:** Write `compute.test.ts`, with one `describe` per madhhab built from that madhhab's `RULES` values:
  - below and above the nisab
  - worn jewellery counted or exempt
  - debt deduction for each mode
  - insolvent and denied money owed each go to `dueLater` or are excluded, per rule
  - Hanafi `fullWeightIfMostlyGold`: 21-karat 100 g counts as 100 g; `pureMetal`: 87.5 g
  - deferred debts deducted only where `deductDeferredDebts` is true
  - `traderKind: 'holding'` under `byTraderKind` goes to `dueLater`
  - an `'unsettled'` rule sends its amount to `unsettled`
  - 21-karat 100 g equals 87.5 g pure
  - **Review Focus 2:** debts larger than assets give `zakatable = 0` and `dueNow = 0`
  - **Review Focus 3:** a currency missing from rates gives `currencyFallback = true` and USD
  - `prices = null` gives `nisab = null`, `reachesNisab = null`, `dueNow = 0`
  - `hawlComplete: null` or `false` gives `dueNow = 0` and `expectedAtHawl` = the full figure; `true` gives the reverse
- [ ] **Step 3:** Run `cd apps/mobile && npx jest src/features/zakat/data --maxWorkers=2`. Expected: FAIL.
- [ ] **Step 4:** Implement `rules.ts` (values copied from Task 0) and `compute.ts`.
- [ ] **Step 5:** Run the same command. Expected: PASS.
- [ ] **Step 6:** Stop for review.

---

### Task 5: Prices client and offline cache (app)

**Files:**
- Create: `apps/mobile/src/core/api/zakat.ts`, `apps/mobile/src/features/zakat/data/price-cache.ts`, `apps/mobile/src/features/zakat/hooks/useZakatPrices.ts`
- Modify: `apps/mobile/src/core/storage/mmkv.ts` (add `storageKeys.zakat = { prices: 'zakat.prices', currency: 'zakat.currency', madhhab: 'zakat.madhhab', reminder: 'zakat.reminder', reminderIds: 'zakat.reminderIds' }`)
- Test: `apps/mobile/src/core/api/zakat.test.ts`, `apps/mobile/src/features/zakat/data/price-cache.test.ts`, `apps/mobile/src/features/zakat/hooks/useZakatPrices.test.tsx`

**Interfaces:**
- Consumes: `apiGet` and `apiError`, following `src/core/api/announcements.ts`, plus the `ZakatPrices` type from `@quran/api-contract`.
- Produces:
  - `getZakatPrices(): Promise<PriceSnapshot | null>`, where 204 gives `null`.
  - `readCachedPrices(): PriceSnapshot | null` and `writeCachedPrices(p: PriceSnapshot): void`, following `whats-new/seen.ts`. A corrupt JSON string returns `null`.
  - `useZakatPrices(): { prices: PriceSnapshot | null; status: 'fresh' | 'stale' | 'none'; refresh: () => Promise<void> }`. It returns the cache at once, fetches in the background, and keeps the cache on any error. A price is stale when it's over 24 h old.

- [ ] **Step 1:** Write the tests:
  - The 200 response maps from snake_case.
  - 204 gives `null`.
  - The cache round-trips, and a corrupt cache gives `null`.
  - The hook shows the cache first, then the fetched value.
  - A network error keeps the cache.
  - `status` is `stale` after 24 h, using fake timers.
- [ ] **Step 2:** Run `npx jest src/core/api/zakat src/features/zakat/data/price-cache src/features/zakat/hooks --maxWorkers=2`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Stop for review.

---

### Task 6: Calculator screen, components, route and Menu card (app)

**Files:**
- Create in `apps/mobile/src/features/zakat/components/`, each with its colocated test:
  - `ZakatMadhhabPicker.tsx` (wraps `SegmentedControl<Madhhab>`, no value at first)
  - `ZakatMadhhabNotice.tsx` (bullets and citations for one madhhab)
  - `ZakatNisabBar.tsx` (nisab, "price as of", stale note, currency picker, retry)
  - `ZakatAmountField.tsx`
  - `ZakatGoldCard.tsx` (rows by karat, worn switch)
  - `ZakatSilverCard.tsx`
  - `ZakatAssetCard.tsx` (one amount field with a title and hint, used for cash, shares (two fields), trade property, trade goods with an optional trader-kind choice, money owed (three fields: expected, debtor cannot pay, debtor denies) and debts (two fields: due this year, deferred); the long-term shares hint notes industrial-company shares (al-Zuhayli pp. 1853–1854))
  - `ZakatSummary.tsx` (total, deducted, zakatable, due now, due-later list, unsettled list, below-nisab line, lunar-year line, disclaimer)
  - `ZakatCurrencySheet.tsx`
  - `ZakatHawlQuestion.tsx` (yes / not-yet segmented question, nothing selected at first; the question text is `zakat.hawl.question.<madhhab>`, worded per the rulings file's Hawl section)
  - `ZakatResultBar.tsx` (compact due-now bar shown above the keyboard while a field is focused)
- Create: `apps/mobile/src/features/zakat/screens/ZakatScreen.tsx`, `apps/mobile/app/zakat.tsx`, `apps/mobile/src/features/zakat/utils/parse-amount.ts`, `price-age.ts`
- Modify:
  - `apps/mobile/src/features/menu/screens/MenuScreen.tsx` (a `MenuGridCard` with `router.push('/zakat' as Href)`)
  - `menu-icons.ts`
  - `apps/mobile/src/core/i18n/locales/ar.json` and `en.json` (`zakat.*`, with the Task 0 notices under `zakat.notice.<madhhab>.<ruleId>`)

**Interfaces:**
- Consumes: `computeZakat` and `RULES` (Task 4), and `useZakatPrices` plus the `storageKeys.zakat` currency and madhhab keys (Task 5).
- Produces:
  - `parseAmount(text: string): number`, which accepts Arabic-Indic and Persian digits, «٫» and "." as the decimal point, and «٬», "," and spaces as group separators. Empty or invalid gives `0`.
  - `priceAge(fetchedAt: string, now: Date): { hours: number; stale: boolean }`, where `hours` is never below 0.
- **Keyboard (developer, 21 Dec 2026): the keyboard pushes the screen up, never covers it.**
  - Follow `MyDuaEditorScreen.tsx`: `KeyboardAvoidingView` with `behavior="padding"` on iOS, plus `automaticallyAdjustKeyboardInsets` and `keyboardShouldPersistTaps="handled"` on the `ScrollView`.
  - The focused field scrolls into view above the keyboard.
  - A compact `ZakatResultBar` (zakatable wealth and due now) stays pinned directly above the keyboard while a field is focused, so the result updates as the user types.
  - No new package (a keyboard library would be native and force a store build).
- The screen keeps its inputs in `useState` only. The madhhab and currency are read from and written to MMKV. On the `expanded` window class, `ZakatSummary` renders as a side column. No figure shows until a madhhab is picked.

- [ ] **Step 1:** Write the `parseAmount` tests (**Review Focus 1**): «١٢٫٥» gives 12.5, «١٬٠٠٠» gives 1000, "1,000.5" gives 1000.5, "abc" gives 0, "" gives 0. Write the `priceAge` tests (**Review Focus 5**): a future `fetchedAt` gives hours 0 and not stale; 25 h gives stale.
- [ ] **Step 2:** Write each component's test (render, props, interaction, RTL, role and label). The `ZakatNisabBar` test also covers the currency fallback note (**Review Focus 3**). It also covers the last-sync line: `fetchedAt` is shown in local time with locale digits, plus an "offline, saved copy" variant.
- [ ] **Step 3:** Run `npx jest src/features/zakat --maxWorkers=2`. Expected: FAIL.
- [ ] **Step 4:** Implement the components to match the Task 3 frames. The screen scrolls in `KeyboardAwareScrollView` (Task 9), then the screen (composition only), the route and the Menu card.
- [ ] **Step 5:** Run `npm run lint && npx tsc --noEmit && npx jest src/features/zakat src/features/menu --maxWorkers=2`. Expected: PASS.
- [ ] **Step 6:** Visual check:
  - Tap a gold field on the simulator. The field and `ZakatResultBar` must sit above the keyboard, and typing must update the bar.
  - Take a screenshot on the booted iPhone 17 Pro: `xcrun simctl io booted screenshot`.
  - Compare it with `python3 packages/design-tokens/scripts/frame-shot.py ZakatV2 <out.png>`. It must match the frame.
- [ ] **Step 7:** Stop for review.

---

### Task 7: Saved zakat date and yearly reminder (app)

**Files:**
- Modify: `apps/mobile/src/core/db/user/schema.ts` to add `zakatDate = sqliteTable('zakat_date', { id: integer('id').primaryKey(), hijriYear: integer('hijri_year').notNull(), hijriMonth: integer('hijri_month').notNull(), hijriDay: integer('hijri_day').notNull(), savedAt: integer('saved_at').notNull() })`, with the comment "Local only (ADR 0027): no sync columns, no outbox". It holds a single row, `id = 1`.
- Generate: `npm run db:generate:user` (new migration after `0010_cool_loners.sql`)
- Create:
  - `apps/mobile/src/features/zakat/data/zakat-date-repository.ts`
  - `apps/mobile/src/features/hijri/data/next-hijri-anniversary.ts`
  - `apps/mobile/src/features/zakat/reminders/zakat-reminder-service.ts`
  - `apps/mobile/src/features/zakat/components/ZakatSaveCard.tsx`, with its test
- Modify:
  - `ZakatScreen.tsx` (adds `ZakatSaveCard`)
  - the reminders settings screen (a zakat reminder row next to the other reminders)
  - `ar.json` and `en.json`
- Test: `next-hijri-anniversary.test.ts`, `zakat-date-repository.test.ts`, `zakat-reminder-service.test.ts`

**Interfaces:**
- Consumes: `toHijri(date, adjustDays)` and `shiftLocalDay` from `src/features/hijri/data/hijri-date.ts`. Also `ensureNotificationChannel(NOTIFICATION_CHANNELS.reminders)`, `ensureReminderPermission`, and the pattern of `src/features/notifications/reminder-service.ts`.
- Produces:
  - `nextHijriAnniversary(from: Date, adjustDays: number): Date`. It returns the local date one Hijri year after `from`. It scans days `from + 350` to `from + 360` for the first day whose Hijri month and day equal `from`'s. If day 30 doesn't exist that month, it uses the last day of that Hijri month.
  - `saveZakatDate(db, today: Date, adjustDays: number): Promise<void>`, `readZakatDate(db): Promise<{ savedAt: Date; hijri: HijriDate } | null>` and `clearZakatDate(db): Promise<void>`.
  - `syncZakatReminder(db): Promise<void>`. It cancels the ids stored in `storageKeys.zakat.reminderIds`. It returns if there's no date or if `storage.getBoolean(storageKeys.zakat.reminder) !== true`. Otherwise it schedules two notifications, 3 days before and on the anniversary at 09:00 local, with body `zakat.reminder.body` (no figures) and the data deeplink `/zakat`, then stores their ids.
  - Saving turns the reminder on by default and calls `syncZakatReminder`. Clearing the date cancels it.

- [x] **Step 1:** Write the `nextHijriAnniversary` tests: (21 Dec 2026)
  - A normal date lands 354 or 355 days later, on the same Hijri day.
  - **Review Focus 4:** day 30 whose next-year month has 29 days lands on day 29.
  - The result is always 350–360 days after `from`.
- [x] **Step 2:** Write the repository and reminder-service tests, with `expo-notifications` mocked: (21 Dec 2026)
  - save, read and clear
  - saving again replaces the row
  - the toggle off schedules nothing
  - re-sync cancels the old ids
  - the body contains no digits from any amount
- [x] **Step 3:** Run `npx jest src/features/hijri/data/next-hijri-anniversary src/features/zakat --maxWorkers=2`. Expected: FAIL. (21 Dec 2026; tests written, then implementation made them pass.)
- [x] **Step 4:** Implement, generate the migration, and wire the save card and the reminders settings row. (21 Dec 2026)
- [x] **Step 5:** Run `npm run lint && npx tsc --noEmit && npm test -- --maxWorkers=2 && npx expo-doctor`. Expected: all pass. (21 Dec 2026: lint, tsc and Jest passed. `expo-doctor` 19/20: packages behind the SDK, same pins as `origin/main`; upgrading them would change the fingerprint.)
- [x] **Step 6:** Visual check against `ZakatV2Saved`, as in Task 6, then shut the simulator down. (21 Dec 2026: iPhone 17 Pro screenshot; saved-card buttons stay on one line. Stored Hijri date format still differs from the frame.)
- [ ] **Step 7:** Stop for review.

---

### Task 8: Spec and docs, final gates

**Files:**
- Modify: `docs/technical-spec.md` (a short zakat section under §12 or a new subsection: the endpoint, storage and reminder), `docs/plans/zakat-calculator.md` (status: built)

- [x] **Step 1:** Add the spec section and link ADR 0125. (21 Dec 2026)
- [x] **Step 2:** Run every gate: (21 Dec 2026)
  - `cd apps/api && composer qa` — Pint, PHPStan 0, Pest 2766 passed / 2 skipped
  - mobile: `npm run lint && npx tsc --noEmit && npm test -- --maxWorkers=2 && npx expo-doctor` — lint, tsc, Jest 12753 passed / 5 skipped. `expo-doctor` 19/20, packages behind the SDK, pre-existing on `origin/main`.
  - `npm run check:html -w @quran/design-tokens`. Its only failures may be the 15 `calendar*` token mismatches that were already there before this work. `check-screens.mjs`: 438 frames.
- [x] **Step 3:** Run `npx eas-cli fingerprint:compare`. Expected: no native change, so this ships as an OTA update. (21 Dec 2026: matches the 1.0.5 store builds that production updates still target — iOS `ddc3bfe7…`, Android `912b6a97…`.)
- [ ] **Step 4:** Hand over to the developer to commit, deploy the API, set the provider key in Railway env, and publish the OTA.

---

### Task 9: Keyboard never covers an input, app-wide (developer, 21 Dec 2026)

**Runs before Task 6**, so the zakat screen uses the shared piece.

**Rule:** tapping any text input moves the content up so the field, and what the user is checking while typing, stay visible above the keyboard. The keyboard never sits over the field. This is iOS-first; Android already resizes the window by default, and only the iOS simulator is used for checks.

**Files:**
- Create: `apps/mobile/src/shared/ui/KeyboardAwareScrollView.tsx`, with its test, exported from `src/shared/ui/index.ts`. It's a `ScrollView` with:
  - `automaticallyAdjustKeyboardInsets`
  - `keyboardShouldPersistTaps="handled"`
  - `keyboardDismissMode="interactive"`
  - every other `ScrollView` prop passed through
- Modify, where the check below fails (each host of a text input):
  - search screens: `SearchScreen`, `IndexScreen`, `NamesListScreen`, `HadithSearchScreen`, `AzkarSearchScreen`, `DuasSearchScreen`
  - player sheet: `PlayerReciterSheet` / `ReciterListHeader`
  - fiqh: `FiqhAskScreen`, `FiqhSourceSheetBody`
  - reader: `AyahActionsPanel` (`NoteEditor`)
  - duas: `MyDuaForm` / `MyDuaEditorScreen`
  - `SuggestScreen`
  - Sibha: `SibhaLabelSheet`, `SibhaCustomTargetSheet`
  - `LocationPickerSheet`
- How to fix each kind:
  - Scrolling screens use `KeyboardAwareScrollView`, or the same three props on their `FlatList`/`SectionList`.
  - Screens with a bottom composer keep `KeyboardAvoidingView behavior="padding"` (iOS), as in `MyDuaEditorScreen`.
  - Bottom sheets rise with the keyboard, using the sheet library's keyboard option if it has one, otherwise `KeyboardAvoidingView`.
- No new package. A keyboard library is native and would force a store build.

- [ ] **Step 1:** Write the `KeyboardAwareScrollView` test: it renders its children, sets the three props, and lets a passed prop override a default.
- [ ] **Step 2:** Run `npx jest src/shared/ui/KeyboardAwareScrollView --maxWorkers=2`. Expected: FAIL, then implement it. Expected: PASS.
- [ ] **Step 3:** On the booted iPhone 17 Pro, focus the input in each host above (axe tap). Screenshot it. Pass means the field is fully visible above the keyboard, and a list's last row can be scrolled above the keyboard. Record pass or fail per host.
- [ ] **Step 4:** Fix each failing host, then re-screenshot. Update that host's existing tests if props change.
- [ ] **Step 5:** Run `npm run lint && npx tsc --noEmit && npx jest src/shared/ui src/features --maxWorkers=2`. Expected: PASS.
- [ ] **Step 6:** Stop for review, with before and after screenshots per fixed host. Shut the simulator down.
