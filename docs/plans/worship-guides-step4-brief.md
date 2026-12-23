# Worship guides, step 4: cite Ibn Baz's web pages (ADR 0126)

Worktree `C:/tbw`, branch `feat/worship-guides`. Don't commit. Work only in `apps/mobile`.

## Why

The step quotes now come from pages on binbaz.org.sa (developer, 20 Dec 2026), not from book pages. The book PDFs had no
usable text. `apps/mobile/src/features/worship-guide/data/sourceTexts.ts` is **generated** by
`tools/worship-guide/build_sources.py` and is already in place. **Never edit it.** Its shape is now:

```ts
export type SourcePage = { title: string; url: string };
export const SOURCE_PAGES = { umrah: {…}, hajj: {…}, hilal: {…}, niyyah: {…}, suhur: {…}, imsak: {…}, insult: {…}, iftar: {…} } as const satisfies Record<string, SourcePage>;
export type SourcePageId = keyof typeof SOURCE_PAGES;
export type SourceQuote = { arabic: string; page: SourcePageId };
export const SOURCE_QUOTES = { 'umrah-ihram': { arabic, page: 'umrah' }, … } as const satisfies Record<string, SourceQuote>;
export type SourceQuoteId = keyof typeof SOURCE_QUOTES;
```

`SourceBook`, `book` and the page number are gone.

## Changes

1. **`data/steps.ts`**: give every step `quote`. The quote id is `<tab>-<step id>`, except umrah `tawafRakahs`, which is
   `'umrah-tawaf-rakahs'`. Examples: umrah `ihram` → `'umrah-ihram'`; hajj `muzdalifah` → `'hajj-muzdalifah'`; siyam `iftar` →
   `'siyam-iftar'`. Keep every `texts` entry as it is. Update the doc comment: quotes are filled in, not empty.
2. **`components/WorshipSourceQuote.tsx`**: the props become `{ arabic: string; source: SourcePage; testID?: string }`.
   - The card, the bar, the Arabic and the English-only note stay exactly as they are.
   - The source line becomes `t('worshipGuide.source', { title: source.title })`. Drop `formatNumber` and `useLocale`
     if nothing else uses them; the note still needs the locale.
   - The doc comment says a passage quoted from a page on Ibn Baz's official site, then the page's title.
   - The source line stays plain text, not a link (as in the approved frames).
3. **`screens/WorshipStepPanel.tsx`**: render
   `<WorshipSourceQuote arabic={quote.arabic} source={SOURCE_PAGES[quote.page]} />`, where
   `const quote = SOURCE_QUOTES[step.quote]`. Import `SOURCE_PAGES` as well.
4. **Locales** `src/core/i18n/locales/ar.json` and `en.json`, under `worshipGuide`:
   - Delete `books` (both keys).
   - `source`: ar `المصدر: ابن باز، «{{title}}»، موقع الشيخ ابن باز`; en `Source: Ibn Baz, “{{title}}” (binbaz.org.sa)`.
   - Change nothing else.
5. **Tests**:
   - `components/WorshipSourceQuote.test.tsx`: the fixture is `arabic: 'FIXTURE quote 1 — not a ruling'`,
     `source: { title: 'FIXTURE page title', url: 'https://example.invalid/fixture' }`.
     - The Arabic source line test expects `المصدر: ابن باز، «FIXTURE page title»، موقع الشيخ ابن باز` exactly.
     - The English one expects `Source: Ibn Baz, “FIXTURE page title” (binbaz.org.sa)` plus the note.
     - Remove the page-digit and second-book tests.
     - Keep the RTL, bar, testID and raw-colour tests.
   - `screens/WorshipStepPanel.test.tsx`: the `../data/sourceTexts` mock returns
     `SOURCE_PAGES: { 'fixture-page': { title: 'FIXTURE page title', url: 'https://example.invalid/fixture' } }` and
     `SOURCE_QUOTES: { 'fixture-quote': { arabic: 'FIXTURE quote — not a ruling', page: 'fixture-page' } }`. Fix whatever
     asserted the book or page line.
   - `data/steps.test.ts`:
     - Every step of every tab now has a `quote` that is a key of `SOURCE_QUOTES`.
     - Every quote's `page` is a key of `SOURCE_PAGES`.
     - Every `SOURCE_QUOTES` key is used by exactly one step.
6. Search the feature for any leftover `book`, `books.` or `tahqiq` / `risalatan` and remove it.

## Gates (from `apps/mobile`)

`npm run lint && npx tsc --noEmit && npx jest src/features/worship-guide src/features/prayer-guide src/features/menu`,
then the full `npm test`. Report each command's real output summary.
