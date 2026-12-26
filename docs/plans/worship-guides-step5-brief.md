# Worship guides — step 5 brief: fuller steps, questions, «أحكام وأسئلة» (ADR 0157)

Work in `apps/mobile` on the current branch. **Do not commit, push, or publish.** The data and strings are done: do not
edit `data/sourceTexts.ts`, `data/questionTexts.ts`, `data/steps.ts`, `data/topics.ts`, the locale files, `tools/`,
`screens/` or `design/`. Write no Quran, dua, hadith or ruling text anywhere; tests use `'FIXTURE …'` words.
Read `src/features/worship-guide/` and `prayer-guide/screens/PrayerGuideScreen.tsx` first and copy their patterns.
Theme tokens only. Every component in its own file with its own test (render, props, interaction, RTL/English, a11y).

## Components (`src/features/worship-guide/components/`)

1. **`WorshipPassages.tsx`** `{ passages: readonly SourcePassage[]; testID = 'worship-passages' }`: the passages in
   order in a `View` with `gap: theme.space[3]`. Each is the `UiText` now in `WorshipSourceQuote` (`arabicTextDirection`,
   lineHeight 28, variant body), testID `${testID}-${i}`. When `passage.gap`, a centred muted `UiText` «…» comes before
   it (testID `${testID}-gap-${i}`), hidden from screen readers.
2. **`WorshipSourceNote.tsx`** `{ source: SourcePage }`: the two caption lines now at the foot of `WorshipSourceQuote`
   (the English-only `worshipGuide.arabicSourceNote`, then `worshipGuide.source`), moved here. gap 4.
3. **`WorshipSourceQuote.tsx`**: prop `arabic: string` becomes `passages`; it uses 1 and 2. Look unchanged.
4. **`WorshipQuestionRow.tsx`** `{ id: QuestionId; testID? }`: one collapsible question; keeps its own open state,
   closed at first.
   - Header: `Pressable`, role `button`, `accessibilityState={{ expanded: open }}`, minHeight 56, padding 14 × 16, row,
     gap space[3]: the title (`UiText` subhead, weight 500, flex 1) and a chevron `Icon` size 16 inkMuted
     (`{ ios: 'chevron.down', android: 'keyboard_arrow_down' }`, up when open; use the names other files already use).
     Pressed: `fillSecondary` background, as in `V2ListRow`.
   - Title: `t('worshipGuide.questions.<id>')` (typed key).
   - Open: under the header, padding horizontal 16, bottom 16, gap space[3]: `WorshipPassages` then `WorshipSourceNote`,
     from `QUESTION_TEXTS[id]`.
5. **`WorshipQuestionList.tsx`** `{ questions: readonly QuestionId[]; label?: string; testID = 'worship-questions' }`:
   optional `PrayerGuideSectionLabel`, then `V2ListGroup dividers="full"` of rows (`key={id}`). Horizontal padding
   space[4], gap 10, like `WorshipSaySection`.

## Screens

6. **`WorshipStepPanel.tsx`**: remove its `PrayerGuideTopBar` (moves to the screen; drop `onClose` only if «تم» does
   not need it: it does, so keep it). After the say section, when `step.questions`, a `WorshipQuestionList` with label
   `worshipGuide.stepQuestions`, `key`ed by tab and step id so its rows close when the step changes.
7. **`WorshipRulingsPanel.tsx`** `{ tab: GuideTab }`: `PrayerGuideStepStrip` with `numbered={false}`,
   `label={t('worshipGuide.topicsLabel')}`, `part="salah"`, items from `WORSHIP_TOPICS[tab]`, testID
   `worship-topic-strip`; then a `ScrollView` (testID `worship-rulings-scroll`, same padding as the step panel, bottom
   padding `Math.max(theme.space[8], insets.bottom)`, back to the top on a new topic) with
   `PrayerGuideStepHeader caption={null}` titled by the topic, and its `WorshipQuestionList` keyed by topic id. Own topic index
   state, 0 at first.
8. **`WorshipGuideScreen.tsx`**: `PrayerGuideTopBar` (title of the guide; `showProgress` only in the steps part), then,
   only when `WORSHIP_TOPICS[guide].length > 0`, a `SegmentedControl` (testID `worship-guide-parts`, label
   `worshipGuide.parts.label`, options `steps`, `rulings`) placed exactly as in `PrayerGuideScreen`; then the step panel
   or the rulings panel. The step index stays in the screen, so it survives a visit to the rulings part. The fasting
   guide has no switch.

## Data tests

9. `steps.test.ts`: update the umrah order (`prepare, ihram, arrive, tawaf, tawafRakahs, sai, halq, after`); add: every
   step question exists in `QUESTION_TEXTS`.
10. New `topics.test.ts`: topic ids unique per guide; questions known and not repeated within a topic; a title for every
    topic in both locales; siyam has none.
11. New `questionTexts.test.ts`: every question is used by a step or a topic; every id has a title in both locales and
    the Arabic one equals the page's own title; urls start with `https://binbaz.org.sa/fatwas/`; no passage is empty, holds
    a newline, or holds a private-use character (U+E000–U+F8FF); the first passage never has `gap`.
12. Update the other tests in the feature, and any elsewhere that these changes break.

## Gates

`npm run lint && npx tsc --noEmit && npx jest src/features/worship-guide src/core/i18n`. Report files changed, counts and results.
