# Zakat calculator: design

Date: 21 Dec 2026 · Status: **built** (21 Dec 2026) · ADR: `docs/adr/0125-zakat-calculator.md`

## Intent

The developer wants a zakat calculator in Taybah (21 Dec 2026): a full calculator covering savings, gold, silver, shares, trade assets and debts. The nisab is worked out from **today's gold and silver price**, not from a fixed number. The reference he showed is the Misr El Kheir calculator (mekeg.org/en/calculator): "something like this but not exactly".

The user picks one of the four Sunni madhhabs **inside the calculator**, and a notice under the picker says how that madhhab calculates, with its source.

## Goals

- One screen. Asset cards, a live summary, and a madhhab picker with a notice.
- The nisab uses a recent gold and silver price in the user's currency, and shows "price as of …".
- Works offline with the last price the phone has. The network is never needed for a tap (non-negotiable #4).
- Every madhhab-specific line cites its source (book, volume and page).
- Arabic first, RTL, every string in i18n (#7).

## Non-goals (v1)

- Saving what the user typed. Inputs live in memory only and are gone when the screen closes. No figure and no amount is ever stored. Only the date of a saved zakat is kept (section 5). **(Developer, 21 Dec 2026: "date only".)**
- A zakat history, or amounts in the reminder.
- Zakat al-fitr, livestock, crops, minerals, crypto.
- The FAQ from the reference page.
- Any pay, donate or charity link. Taybah earns no money and is not a charity.

## Anti-goals

- Presenting one madhhab as the right one. All four are equal choices, and none is pre-selected as "recommended".
- A madhhab line with no source shown.
- A calculator that blocks or shows nothing because the price couldn't be fetched.

## Constraints

- **Non-negotiable #2:** the app calls only our API. The price provider is called **only by `apps/api`**, and its key lives only in the API env.
- **Non-negotiable #6, exception (developer, 21 Dec 2026):** the madhhab notices are short summaries **written by Claude from one modern book**, with no expert review (the developer declined review). Each line shows its citation so users can check it. This exception goes in ADR 0125.
- **App earns no money:** the provider's free tier and terms must allow showing prices inside a free app. If none does, stop and ask.
- **New dependency rule:** no new package unless the content plan's version table allows it. None is expected: the API uses Laravel's `Http` client, and the app uses existing UI and storage.
- **Release:** no native change, so it ships as an OTA update (`eas update --channel production`). The API change ships with `openapi.json` and the generated types (`npm run generate -w @quran/api-contract`).
- **Frontend rule:** one component per file, each with its colocated test; the screen only composes components; apple-design skill; review against the frames.

## Source of the rulings (decided)

**Wahbah al-Zuhayli, *al-Fiqh al-Islami wa Adillatuh* (Dar al-Fikr), the zakat chapter.** It sets out each of the four madhhabs separately, and it covers paper money and shares (developer agreed to a modern book on 21 Dec 2026; Claude picked this one).

- The app shows short summaries plus a citation (volume and page of the Dar al-Fikr edition). It never reproduces passages from the book.
- Where the book gives no classical per-madhhab position (shares), the notice states the book's contemporary view, the same for all four madhhabs, and says so in the text.
- The edition and page numbers are recorded in the rules table, so a future fix touches one place.
- **Edition (Claude's call, 21 Dec 2026):** cite the Dar al-Fikr printed edition of **10 volumes (4th edition)**. Pages may be taken from a digital copy (for example Shamela) only if that copy follows the printed pagination. The citation names volume and page of that print. The spike's library doesn't hold this book.

## Approaches considered

| | Approach | Trade-off | |
|---|---|---|---|
| **A** | API fetches prices on a schedule and serves them; the madhhab rules are a fixed table in the app | Smallest. Fixing a ruling needs an OTA, which is cheap here | **Picked (developer, 21 Dec 2026)** |
| B | Same, but the rules are also served by the API (MySQL + content pack) | A ruling could be fixed without an app release, at the cost of a table, a pack and sync work | Rejected: an OTA is already cheap |
| C | No price feed; the user types today's gold price | Simplest, but goes against the request | Rejected |

## Design

### 1. Price feed (API)

- A scheduled job fetches the **gold and silver price per gram in USD**, plus **USD exchange rates** for the supported currencies, from one free provider, and stores the latest snapshot (with its fetch time) in MySQL.
- How often: as often as the free tier allows, at most every hour and at least once a day.
- If the provider fails, the last stored snapshot stays, and the job logs and retries on the next run.
- **One endpoint:** `GET /api/v1/zakat/prices` returns the snapshot: `fetched_at`, gold and silver price per gram in USD, and rates for each supported currency. Public, cached and rate-limited like the other content endpoints.
- **Converting to grams:** pure 24-karat gold per gram. Silver uses the provider's pure-silver price.
- **Domain:** `apps/api/app/Domains/Zakat/`, following `laravel-standards`. Provider settings go in `config/services.php`, next to `dorar`.

### 2. Supported currencies

- **EGP is the default** (developer, 21 Dec 2026), and the user can pick another.
- **Claude's call:** about 15 currencies: EGP, SAR, AED, KWD, QAR, BHD, OMR, JOD, USD, EUR, GBP, TRY, MYR, IDR, PKR. Trim to what the chosen provider supports.
- The chosen currency is remembered on the phone (a preference, not financial data).

### 3. The calculation (app)

- One pure function, `computeZakat(inputs, madhhab, prices, currency)`, returns: total assets, deducted debts, zakatable wealth, the nisab used (and whether it came from gold or silver), whether wealth reaches the nisab, and zakat due at 2.5%.
- **Inputs (cards):**
  1. Cash: bank balances and cash at home.
  2. Gold: grams by karat (24, 21, 18), split into **saved/investment** and **worn jewellery**.
  3. Silver: grams, split the same way.
  4. Shares and funds: market value.
  5. Property bought to resell (not your home).
  6. Trade goods: inventory held for sale.
  7. Money owed to you, split into **expected to be repaid** and **doubtful**.
  8. Debts you owe that fall due within the year (deducted).
- **The madhhab rules table** sets a value for each rule, and each value has its citation:
  1. The nisab that applies to cash and trade wealth: gold, silver, or the lower of the two.
  2. Whether gold and silver are added together to reach the nisab.
  3. Whether worn jewellery counts.
  4. Whether debts you owe are deducted, and from which assets.
  5. Which money owed to you counts (expected and/or doubtful).
  6. How shares count (market value, or the zakatable share of the company).
  7. Gold and silver purity for the nisab (pure metal).
- **Nisab weights:** 85 g of gold and 595 g of silver, unless the book gives a different weight for a madhhab. If it does, the table holds the book's figure.
- **Zakat due later (Claude's call, 21 Dec 2026):** where the book says a madhhab takes zakat only when money is received or goods are sold (for example doubtful debts, or the Maliki trader who holds stock waiting for a price), that amount is **not** added to today's zakat. The summary shows it on its own line, "due when received / sold", with the rule's citation. `computeZakat` returns `dueNow` and `dueLater` (list of items with their reason).
- **Trade goods (Claude's call):** add rule 8, how trade goods are valued and when they are due. If the book makes the Maliki active/holding trader split, the trade-goods card shows a two-way choice ("I trade continuously" / "I hold stock to sell at a good price") only while Maliki is picked.
- **Shares (Claude's call):** the shares card splits **held to trade** (market value) from **held long term**. The long-term line follows the book's view; if it needs company figures the user doesn't have, the screen uses the book's fallback, and if the book gives none, see the next point.
- The values in the table come only from the books named here. **When al-Zuhayli doesn't settle a rule for a madhhab, the builder uses a second modern book (developer, 21 Dec 2026)**, cited the same way:
  - **Classical rulings:** first, *al-Fiqh 'ala al-Madhahib al-Arba'a* by 'Abd al-Rahman al-Jaziri. Claude's call: it sets out each madhhab separately, and it's out of copyright.
  - **Modern assets (shares, funds):** first, *Fiqh al-Zakah* by Yusuf al-Qaradawi. Claude's call.
  - **If neither settles it:** the amount is shown on its own line, "our sources don't settle this for this madhhab", and isn't added to the zakat. The builder never fills a gap from its own reasoning.
  - Every gap filled from a second book is listed in ADR 0125.
- Unit tests cover every rule for every madhhab, below and above the nisab, deducting debts, the karat conversion, and the currency conversion.

### 4. The screen (app)

A text sketch (frames come first, see below):

```
┌ حاسبة الزكاة ─────────────────────────┐
│ [حنفي] [مالكي] [شافعي] [حنبلي]        │  segmented picker
│ ┌───────────────────────────────────┐ │
│ │ How the Hanafi madhhab counts:    │ │  notice, changes with the picker
│ │ • nisab … • worn jewellery …      │ │
│ │ • your debts … • money owed …     │ │
│ │ al-Zuhayli, al-Fiqh al-Islami,    │ │
│ │ vol. x, p. y                      │ │
│ └───────────────────────────────────┘ │
│ Nisab today: ٥٨٤٬٨٠٠ ج.م (85 g gold)   │
│ Price as of 21 Dec, 11:30 · [EGP ▾]   │
│ [Cash] [Gold] [Silver] [Shares] …     │  asset cards
│ ───────────────────────────────────── │
│ Zakatable wealth · Zakat due (2.5%)   │  live summary, sticky
│ "Due if a full lunar year has passed" │
└───────────────────────────────────────┘
```

- **Egyptian option (developer, 21 Dec 2026):** a fifth choice, **first** in the picker: «الإفتاء المصرية», the current official Egyptian method of Dar al-Ifta al-Misriyya. Its rules and notice come only from Dar al-Ifta's published fatwas, each cited by fatwa number and link. Rules its fatwas don't settle are "unsettled". The rulings file has a section for it.
- **Madhhab picker:** a segmented control. Nothing is chosen the first time, so the user must pick before a figure shows. The last pick is remembered on the phone. Switching recalculates at once.
- **Hawl question (developer, 21 Dec 2026):** above the summary: «هل مرّ حول هجري كامل منذ بلغ مالك النصاب؟» / "Has a full Hijri year passed since your money reached the nisab?" [Yes] [No / not sure].
  - **Yes:** zakat is shown as due now.
  - **No / not sure:** the same figure shows as "expected when your year completes", with an offer to save today as the start of the year (section 5) so the reminder fires when it ends.
  - Nothing is selected at first, and the figure shows as expected until the user answers.
  - The madhhab notice adds that madhhab's hawl rule for money gained during the year (from the books, cited).
  - **Wording follows the picked madhhab (Claude's call, 21 Dec 2026, from the rulings file's Hawl section):**
    - **Hanafi:** start and end of the year only.
    - **Shafi'i and Hanbali (cash):** above the nisab the whole year, with no dip.
    - **Shafi'i trade goods:** end of the year only.
    - **Maliki:** as the rulings file gives it.
    - Each wording is cited.
  - **Money gained mid-year:** Hanafi adds it to the current year; the others add only trade profit. A single total can't separate it, so this is a cited notice line, not a calculation.
- **Summary:** under the nisab, the honest line "zakat isn't required, but you can still give". No pay button.
- **Expanded window:** the summary becomes a side column, as on the reference page (`useWindowClass()`, never device checks).
- **Last price sync (developer, 21 Dec 2026):** the nisab area always shows when the price was last synced: «آخر تحديث للسعر: ٢١ ديسمبر، ١١:٣٠» / "Price last updated: 21 Dec, 11:30". This is the server's `fetched_at`, shown in local time. The server syncs every 8 hours, so the screen also says roughly when the next sync is due. When the app is using its saved copy offline, the line says so.
- **Price states:**
  - **Fresh:** "price as of …".
  - **Stale (over 24 h):** the same line, plus a note that it may be out of date.
  - **No price ever fetched and offline:** the cards still add up wealth, and the nisab and due lines say a price is needed, with a retry button.
- **Keyboard (developer, 21 Dec 2026):** a focused field pushes the screen up instead of the keyboard covering it, and a compact result bar stays visible just above the keyboard, so the user sees zakat due while typing.
- **Numbers** use the app's locale formatting (Arabic-Indic digits in Arabic).
- **A one-line disclaimer** at the bottom: this is an estimate, so ask a scholar about your own case.
- **Entry point (developer, 21 Dec 2026):** a gold row in the Menu’s العبادة list, opening the `/zakat` route.

### 5. Saved zakat date and yearly reminder (developer, 21 Dec 2026)

- **Saving:** after a calculation, a "Save this zakat" button stores **only the Hijri date** of that day: no amounts, no inputs, no madhhab, no currency. Saving again replaces the date, so there is one zakat date per user.
- **Storage:** the date goes in `user.db` through the usual personal-write path (#4). v1 is local-only (ADR 0027).
- **Reminder:** a local notification one Hijri year later, tapping through to the calculator.
  - It's scheduled through the existing `reminders` and `notifications` features. Hijri dates come from the `hijri` feature.
  - Wording: "Your zakat year is complete", with no figures.
  - **Claude's call:** one notification a few days before, and one on the day.
- **Control:** the user can turn the reminder off, or clear the saved date, from the calculator and from the reminders settings, like the other reminders.
- **Tests:** cover the Hijri-year date maths, rescheduling after a new save, and cancelling when the date is cleared or the reminder is off.
- **Frames:** add the saved state (date shown, reminder toggle) to the frame list in section 6.

### 6. Design flow

- **Use the new design, redesign v2 (developer, 21 Dec 2026; ADR 0116).** Frames go in `screens/frames/redesign-v2/`, built only from the v2 components in `screens/screens.css`, with the same look as the other v2 screens (for example `AsmaaListV2`, `SibhaV2LabelSheet`). The app components follow the v2 components already in the app.
- Draw the frames first, in `screens/frames/redesign-v2/`:
  - Calculator in light and in dark.
  - Below the nisab.
  - Offline with no price.
  - The notice open for one madhhab.
  - The expanded window.
- Then rebuild with `build.py` and `build_reference.py`, and hand over the review link (ADR 0087). The captions follow the standing approval: "Approved by the developer".

### 7. Docs

- **ADR 0125:** the feature, the #6 exception, the source book, and the price provider, which only the server calls.
- **Spec:** a short section, as CLAUDE.md requires.
- **Content plan:** the provider's licence and terms.

## Left to the builder

- **Price provider:** compare the free tiers of metals.dev, GoldAPI and MetalpriceAPI, or similar, and pick one. Criteria: XAU and XAG per gram or troy ounce, FX for the currency list, terms that allow display in a free app, and a request cap that fits the schedule. Record the choice in ADR 0125.
- The table and field names, the cache time-to-live, the exact schedule, and the rate limit.
- Where the snapshot and preferences are stored on the phone, using the app's existing pattern for small cached values.
- The component split of the screen, within the frontend rule.
- The exact wording of each notice (from the book) and of the UI strings, in Arabic and English.
