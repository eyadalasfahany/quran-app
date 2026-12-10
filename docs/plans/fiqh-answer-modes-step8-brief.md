# Brief: fiqh answer modes, plan step 8 (app)

Plan: `docs/plans/fiqh-answer-modes.md` step 8. Decisions: ADR 0114. Backend is done (step 7, commit 55cd089): the contract in `packages/api-contract/src/schema.d.ts` already has `mode`/`sources` on `AskFiqhQuestionRequest`, `mode`/`filtered` on `FiqhAnswerResource`, and `GET /fiqh/sources` → `FiqhSourceListResource`.

Read first: `apps/mobile/CLAUDE.md`, the root `CLAUDE.md` frontend rule, `.agents/skills/apple-design/SKILL.md`, and the four approved frames:
`screens/frames/fiqh/FiqhModePicker.html`, `FiqhSourceFilter.html`, `FiqhFastAnswer.html`, `FiqhFilteredEmpty.html`.
Copy their text exactly into i18n (ar from the frame; en a faithful translation). Follow the patterns of the existing
`FiqhNarrowedStatus`, `FiqhNarrowedNote`, `FiqhChatSection`, `FiqhChatSummary`, `FiqhCitationSheet` components.

## Rules

- Every UI component is its own file in `src/features/fiqh/components/` with a colocated test: render, variants/props, interaction, RTL, accessibility role and label.
- Screens only compose components. No hard-coded text: every string in `src/core/i18n/locales/{ar,en}.json` under `fiqh.*`.
- Tokens only (`theme.*`), no literal colours or sizes. `useWindowClass()` for layout, never device checks.
- Quotes and source names are shown byte for byte (never trimmed or changed).
- Offline-first: the choice is written to `user.db` before anything else; no network on the tap path for saving it.

## 1. API (`src/features/fiqh/api/fiqh-api.ts`)

- Types: `FiqhAnswerMode = FiqhAnswer['mode']`; `FiqhSourceSelection = NonNullable<components['schemas']['AskFiqhQuestionRequest']['sources']>`; `FiqhSourceList = components['schemas']['FiqhSourceListResource']`.
- `startQuestion(question, history, options?: { allSections?: boolean; mode?: FiqhAnswerMode; sources?: FiqhSourceSelection | null })`: send `mode` only when `'fast'`; send `sources` only when it leaves something out (see `isEverything` below). `allSections: true` also sends no `sources` (the server ignores it then anyway).
- `fetchSources(): Promise<FiqhSourceList | null>`: `GET /fiqh/sources`, `null` on any failure (the sheet then shows only the five branch rows, without book lists).
- `isEverything(selection)`: true when `branches` is absent or has all five, and both excluded lists are empty.
- Tests for each, in `fiqh-api.test.ts`.

## 2. Storage (`user.db`)

- Add to `fiqh_conversation` in `src/core/db/user/schema.ts`: `mode text not null default 'detailed'` (enum `['fast','detailed']`) and `sources text` (nullable JSON of `FiqhSourceSelection`; null = every source). Generate the migration with `npm run db:generate:user` (do not hand-write SQL); it must be additive.
- `fiqhConversationRepository.ts`: `loadConversationSettings(conversationId)` → `{ mode, sources }`; `saveConversationSettings(conversationId, settings)`; a new conversation takes the mode of the most recent conversation (last mode is the default), and every source (sources null). Tests in the repository test file, including the migration on an existing database.

## 3. Components (new files, each with a test)

1. `FiqhModeChip`: the header chip showing «سريع» or «مفصّل» (frame FiqhModePicker, header). Button role, label names the current mode and that it opens the menu.
2. `FiqhModeMenu`: the two-option menu of FiqhModePicker: title and description of each mode, the current one checked. `onSelect(mode)`.
3. `FiqhSourcesChip`: header chip «كل المصادر», or the count text of FiqhFilteredEmpty («مصدران مختاران», with correct Arabic plural rules via i18n plurals).
4. `FiqhSourceSheet`: the sheet of FiqhSourceFilter: «إعادة الضبط», «تم», the intro note, a row per madhhab with its switch and «N كتب من M» (Arabic-Indic digits as the frame shows), a book picker per madhhab («اضغط لاختيار الكتب»), an unticked madhhab shows «لن يُبحث فيه», the fatwas row with its muftis. At least one branch must stay on: the last switch is disabled. `onDone(selection)`. Works with `sources === null` (branch rows only).
5. `FiqhFastAnswer`: the answer of FiqhFastAnswer: the line «أقرب النصوص من كل المصادر · …» (count of quotes with evidence, plural rules), a flat numbered list (each quote: «[n] madhhab · كتاب» header, the quote with its `focus` span marked «موضع الدليل» as in the frame, the citation), the summary (reuse `FiqhChatSummary`), the fixed line «هذه أقرب النصوص إلى سؤالك، وليست عرضًا لأقوال المذاهب كلها.», and the button «عرض الإجابة المفصّلة» (`onShowDetailed`). Numbers follow the answer's own `number` fields, never re-numbered.
6. `FiqhFilteredEmpty`: when `answer.filtered` is true and every listed section has status `none`: «بحثنا في المصادر التي اخترتها: …» (the listed branch names joined as the frame shows), the per-section «لم نجد نصًا في هذا الفرع» rows, the note «لم نجد نصًا في المصادر التي اخترتها. قد نجده في المصادر الأخرى.», and the button «ابحث في كل المصادر» (`onSearchAll`).

## 4. Wiring

- `FiqhTurn`: `answer.mode === 'fast'` → `FiqhFastAnswer`; filtered and all-empty → `FiqhFilteredEmpty`; otherwise as today. A filtered answer with quotes renders like a normal answer, listing only its sections.
- `useFiqhChat`: hold `mode` and `sources` from the conversation settings; `setMode`, `setSources` save to `user.db` first, then update state; every ask passes them. `showDetailed(turn)` re-asks the same question with `mode: 'detailed'` for that one question (the conversation's mode is unchanged). `searchAll` (existing) also drops the selection for that one question.
- `FiqhAskScreen`: header shows `FiqhModeChip` and `FiqhSourcesChip`, opening `FiqhModeMenu` and `FiqhSourceSheet` (the sheet fetches the list once when first opened).

## Gates

`npm run lint && npx tsc --noEmit && npm test && npx expo-doctor` in `apps/mobile`. Do not commit. Report files changed, test counts, and anything in the frames you could not match.
