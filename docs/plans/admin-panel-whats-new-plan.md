# Admin panel and «ما الجديد» — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Project rule: implementation goes to a Haiku `taybah-implementer`; the orchestrator reviews each diff against this plan, the design and the frames. The developer commits (commits on `main` are fine).

**Goal:** A Taybah-styled Filament admin panel at `/admin` whose first page manages «What's new» announcements, and an app popup that shows the newest unseen announcement once, with a button to the announced feature.

**Architecture:** API: Filament 5 panel (English first, MFA, one admin by env allow-list) plus an `Announcements` domain (table, enum, repository, service, public `GET /api/v1/announcements/current`, images on R2). App: a `whats-new` feature that fetches the current announcement on launch and foreground, keeps seen ids in MMKV, and shows its own dialog over the main tabs only when the force-update popup is not showing. App side ships as OTA.

**Tech Stack:** Laravel 13, PHP 8.5, Filament 5 (`filament/filament` ^5.10, content plan pins 5.10.3), Livewire 4.4 (installed), Pest, Scramble; Expo SDK 58, Expo Router, react-native-mmkv, Jest + RNTL.

**Spec:** `docs/plans/admin-panel-whats-new.md` (approved 30 Nov 2026). Read it before any task.

## Global Constraints

- Panel path `/admin` on `app.taybah-app.com`; `web` middleware; `database` sessions (table exists).
- Panel language English (LTR). The optional Arabic toggle is deferred: Filament has no built-in switcher and it would need a plugin.
- Access: `canAccessPanel` true only for emails in `ADMIN_EMAILS` (comma-separated env) → `config('admin.emails')`.
- Two-step login: Filament app authentication (authenticator app) with recovery codes; required for the admin.
- Admin account only via `php artisan taybah:admin {email}`; it also resets password and clears two-step login. No registration, no email password reset.
- Panel sends `X-Robots-Tag: noindex`; login throttled (Filament default).
- Theme without a Vite build in the API image: Filament `colors()`, `font()`, `brandLogo()`, `darkMode()`, plus one plain CSS file registered with `FilamentAsset`. Colours and radii from `packages/design-tokens/src` (`brand`, `gold`, surfaces); font IBM Plex Sans Arabic (served locally from `public/fonts`, OFL licence copied alongside).
- Images: JPEG/PNG/WebP only (no SVG), ≤ 2 MB, re-encoded to WebP on upload (drops EXIF), stored on R2 disk `r2` at `announcements/<sha256-of-bytes>.webp`, public URL `config('admin.r2_public_base')` (`https://audio.taybah-app.com`) + `/` + key. Env: `R2_ACCESS_KEY_ID`, `R2_SECRET`, `R2_ACCOUNT_ID`; bucket default `quran`.
- Live announcement: `is_published` and (`starts_at` null or ≤ now) and (`ends_at` null or > now). Newest: order by `COALESCE(starts_at, published_at)` desc, then `id` desc. `published_at` is set the first time `is_published` becomes true.
- Destinations enum (`AnnouncementDestination`, OpenAPI enum, generated TS): `none`, `tafsir`, `ayah`, `seerah`, `hadith`, `azkar`, `duas`, `prayer_guide`, `salah`, `daily_goals`, `reader_settings`, `discover`. `tafsir` and `ayah` require `verse_key` (`surah:ayah`, surah 1–114, ayah within that surah's count).
- Text limits: title ≤ 80 chars, body ≤ 500 chars, button label ≤ 30 chars, per language. Arabic and English both required for title and body; button label required unless destination is `none`.
- App: popup only when the first route segment is `(main)`, never while the force-update popup is visible, at most once per app session, marked seen the moment it appears. Seen ids kept as a JSON array in MMKV key `whatsNew.seenIds` (keep the last 50).
- App image: if not loaded within 3000 ms, or on error, show the feature icon instead; never a broken image.
- No religious text in fixtures or frames: placeholders only (`FIXTURE announcement 1`).
- Gates: API `composer qa`; contract `npm run generate -w @quran/api-contract`; mobile `npm run lint && npx tsc --noEmit`, Jest scoped with `--maxWorkers=2` (never two Jest runs at once), `npx expo-doctor`; deps changed → `composer audit`.

## Review Focus

1. Admin with MFA not yet set up → Filament forces setup before the panel opens (test: admin without secret is redirected to the MFA setup page). Owned by Task 2.
2. Two announcements live, the newer one already seen → the app shows nothing (only the newest is offered; older unseen ones are skipped). Test in Task 5 (`use-whats-new`).
3. Server returns a destination the app doesn't know (newer server) → button hidden, «Later» still closes. Test in Task 5 (`announcementHref`) and Task 6 (dialog without primary button).
4. Image URL slow or 404 → icon shown after 3 s or on error, popup still usable. Test in Task 6 (`WhatsNewDialog` with fake timers).
5. Announcement with `ends_at` in the past or `starts_at` in the future → endpoint returns 204. Test in Task 3.

---

### Task 1: Frames and records

**Files:**
- Create: `screens/frames/home/WhatsNew.html`, `WhatsNewNoImage.html`, `WhatsNewEnglish.html` (copy a sibling dialog frame, e.g. the force-update dialog frame; grep `screens/index.html` for "update").
- Create: `screens/frames/admin/AdminLogin.html`, `screens/frames/admin/AdminWhatsNewList.html`, `screens/frames/admin/AdminWhatsNewEdit.html` (desktop 1280 × 800 frames; English, LTR).
- Modify: `screens/index.html` (one `gx-fig` per frame, captions ending «Approved by the developer»), `design/screens/scripts/build.py` (`ID_STACK` for the admin frames if the build puts them in `misc`).
- Create: `docs/adr/0103-admin-panel-and-announcements.md` (status accepted; records the design's decisions and that ADR 0027 still holds for app users).
- Modify: `docs/technical-spec.md` §3 (Announcements domain, Filament panel), §9 (endpoint row), §10 (admin auth), §12 (popup); `docs/content-plan.md` (Filament pinned, now used).

- [ ] **Step 1:** Draw the popup frames: centred card on dimmed backdrop; image area on top (16:9, token radius); title (UI font, title size); body (≤ 5 lines); primary button in `brand`; «لاحقًا» text button. `WhatsNewNoImage` shows the feature icon in a `brandSurface` circle instead of the image. English variant LTR.
- [ ] **Step 2:** Draw the admin frames in the Taybah look: login card with the mosque logo, email, password, then the 6-digit code step; sidebar with «What's new»; list table (title, status badge Published/Draft/Scheduled, start, end); edit form with Arabic/English tabs, image upload, button label, destination select, ayah field, published toggle, dates.
- [ ] **Step 3:** Rebuild `python3 design/screens/scripts/build.py && python3 design/scripts/build_reference.py`; run `npm run check:html -w @quran/design-tokens`. Expected: `0 mismatches`, all frames loaded.
- [ ] **Step 4:** Render `python3 packages/design-tokens/scripts/frame-shot.py WhatsNew <scratchpad>/WhatsNew.png` and look at it.
- [ ] **Step 5:** Write ADR 0103 and the spec/content-plan edits.

### Task 2: Filament panel, Taybah theme, admin access

**Files:**
- Modify: `apps/api/composer.json` (`filament/filament:^5.10`).
- Create: `apps/api/app/Providers/Filament/AdminPanelProvider.php` (register in `bootstrap/providers.php`).
- Create: `apps/api/config/admin.php` (`emails` from `ADMIN_EMAILS`, `r2_public_base` default `https://audio.taybah-app.com`).
- Modify: `apps/api/app/Models/User.php` (implements `FilamentUser`, `HasAppAuthentication`, `HasAppAuthenticationRecovery`).
- Create: migration adding `app_authentication_secret` (text, encrypted cast, null) and `app_authentication_recovery_codes` (text, encrypted array cast, null) to `users`.
- Create: `apps/api/app/Domains/Identity/Console/CreateAdminCommand.php` (`taybah:admin {email}`), registered in a new `IdentityServiceProvider` or the existing provider pattern.
- Create: `apps/api/resources/css/admin.css`, `apps/api/public/fonts/IBMPlexSansArabic/*` (copy from `apps/mobile/assets/fonts/IBMPlexSansArabic/`, with its licence), `apps/api/public/images/admin-logo.svg` (from `design-assets/`).
- Modify: `apps/api/.env.example` (`ADMIN_EMAILS=`, `R2_ACCESS_KEY_ID=`, `R2_SECRET=`, `R2_ACCOUNT_ID=`).
- Test: `apps/api/tests/Feature/Admin/AdminPanelAccessTest.php`, `apps/api/tests/Feature/Admin/CreateAdminCommandTest.php`.

**Interfaces:**
- Produces: panel id `admin`, path `admin`; `config('admin.emails'): list<string>`; `config('admin.r2_public_base'): string`; command `taybah:admin {email}`.

- [ ] **Step 1: Failing tests**
  - `it('redirects a guest from /admin to the login page')` → `get('/admin')->assertRedirect('/admin/login')`.
  - `it('forbids a signed-in user whose email is not an admin')` → user `x@example.com`, `ADMIN_EMAILS=a@example.com`, `actingAs(user)->get('/admin')->assertForbidden()`.
  - `it('sends an admin without two-step login to its setup')` → admin with null secret; response redirects to Filament's MFA setup route.
  - `it('opens the dashboard for an admin with two-step login')` → admin with secret set; `assertOk()`.
  - `it('sends noindex on the login page')` → `get('/admin/login')->assertHeader('X-Robots-Tag', 'noindex')`.
  - `CreateAdminCommandTest`: `it('creates an admin with the given password')` (`expectsQuestion('Password', 'secret-pass-123')`, user exists, `Hash::check`); `it('resets password and clears two-step login for an existing admin')` (secret and recovery codes become null).
- [ ] **Step 2:** Run `php artisan test --compact tests/Feature/Admin` → FAIL (no panel).
- [ ] **Step 3:** `composer require filament/filament:^5.10` then `php artisan filament:install --panels --no-interaction`; adapt the generated provider: `->id('admin')->path('admin')->login()->colors([...tokens...])->font(...)->brandLogo(asset('images/admin-logo.svg'))->darkMode()->multiFactorAuthentication([AppAuthentication::make()->recoverable()], isRequired: true)`, a middleware adding `X-Robots-Tag: noindex`, CSS via `FilamentAsset::register([Css::make('taybah-admin', resource_path('css/admin.css'))])`. Default locale `en`.
- [ ] **Step 4:** Implement `CreateAdminCommand` (asks for the password as a secret, min 12 chars; creates or updates the user; clears both MFA columns; prints that the email must also be in `ADMIN_EMAILS`).
- [ ] **Step 5:** Run the tests → PASS. Run `composer qa` and `composer audit` → green.
- [ ] **Step 6:** Visual check: `php artisan serve`, open `/admin/login` in the browser, compare with `AdminLogin` frame; fix theme until it matches.

### Task 3: Announcements domain and public endpoint

**Files:**
- Create: migration `create_announcements_table`: `id`, `title_ar`/`title_en` varchar(80), `body_ar`/`body_en` varchar(500), `image_key` varchar(120) null, `button_label_ar`/`button_label_en` varchar(30) null, `destination` varchar(32), `verse_key` varchar(7) null, `is_published` bool default false, `published_at`/`starts_at`/`ends_at` datetime(6) null, timestamps; index (`is_published`, `starts_at`).
- Create under `apps/api/app/Domains/Announcements/`: `Enums/AnnouncementDestination.php`, `Models/Announcement.php`, `Repositories/Contracts/AnnouncementRepository.php`, `Repositories/Eloquent/EloquentAnnouncementRepository.php`, `Data/AnnouncementData.php`, `Services/AnnouncementService.php`, `Http/Controllers/CurrentAnnouncementController.php`, `Http/Resources/AnnouncementResource.php`, `AnnouncementsServiceProvider.php`, `routes.php`.
- Modify: `apps/api/config/filesystems.php` (disk `r2`: driver `s3`, key `R2_ACCESS_KEY_ID`, secret `R2_SECRET`, region `auto`, bucket `env('R2_BUCKET','quran')`, endpoint `https://{R2_ACCOUNT_ID}.r2.cloudflarestorage.com`, `use_path_style_endpoint` true, visibility private).
- Create: `apps/api/database/factories/AnnouncementFactory.php` (states `published()`, `scheduled()`, `expired()`).
- Test: `apps/api/tests/Feature/Announcements/CurrentAnnouncementTest.php`.
- Modify: `packages/api-contract/openapi.json`, `packages/api-contract/src/schema.d.ts` (regenerated).

**Interfaces:**
- Produces: `AnnouncementService::current(CarbonImmutable $now): ?AnnouncementData`; `AnnouncementDestination` (string-backed, values in Global Constraints) with `needsVerse(): bool`; route `GET /api/v1/announcements/current` named `v1.announcements.current`, middleware `throttle:content`, `cache.headers:public;max_age=300;etag`.
- Response 200 (JSON, `$wrap = null`): `{ "id": int, "title": {"ar": string, "en": string}, "body": {"ar": string, "en": string}, "image_url": string|null, "button": {"label": {"ar": string, "en": string}, "destination": AnnouncementDestination, "verse_key": string|null} | null }` (`button` null when destination is `none`). No live announcement: 204 (`#[Response(204)]` on the controller for Scramble).

- [ ] **Step 1: Failing tests**
  - `it('returns 204 when nothing is published')`.
  - `it('returns the newest live announcement by start date')` → two published, `starts_at` yesterday (id 2) and today (id 1): returns id 1.
  - `it('falls back to published_at when starts_at is null')`.
  - `it('ignores drafts, future starts and past ends')` → returns 204 (Review Focus 5).
  - `it('returns a null button for destination none')` and `it('returns the verse key for tafsir')`.
  - `it('returns the public R2 URL for the image')` → `image_key = 'announcements/abc.webp'` → `image_url = 'https://audio.taybah-app.com/announcements/abc.webp'`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement the domain following the Feedback domain's layering (`apps/api/app/Domains/Feedback`) and `apps/api/CLAUDE.md`; register the provider.
- [ ] **Step 4:** Run tests → PASS; `composer qa` green.
- [ ] **Step 5:** `npm run generate -w @quran/api-contract` from the repo root; confirm the path, the enum and the 204 are in `openapi.json` and `schema.d.ts`.

### Task 4: «What's new» page in the panel

**Files:**
- Create: `apps/api/app/Filament/Resources/Announcements/AnnouncementResource.php` with its `Pages/` (List, Create, Edit) and `Schemas/AnnouncementForm.php`, `Tables/AnnouncementsTable.php` (Filament 5 resource layout from `make:filament-resource`).
- Create: `apps/api/app/Domains/Announcements/Services/AnnouncementImageStore.php` (`store(UploadedFile|TemporaryUploadedFile $file): string` returns the R2 key; re-encodes to WebP with GD, max 1600 px wide, key `announcements/<sha256>.webp`).
- Create: `apps/api/app/Domains/Announcements/Rules/ValidVerseKey.php` (surah 1–114; ayah ≤ the surah's ayah count from the `chapters` table or the existing Quran metadata source).
- Test: `apps/api/tests/Feature/Admin/AnnouncementResourceTest.php` (Livewire tests), `apps/api/tests/Unit/Announcements/ValidVerseKeyTest.php`.

**Interfaces:**
- Consumes: `Announcement` model, `AnnouncementDestination::needsVerse()`, disk `r2`, `config('admin.r2_public_base')`.
- Produces: sidebar item «What's new» (navigation label, `heroicon-o-sparkles`), table columns title (en), status (Draft/Scheduled/Live/Ended), starts, ends.

- [ ] **Step 1: Failing tests**
  - `it('creates a published announcement and sets published_at')` (Livewire `CreateAnnouncement` fill + `call('create')`, `assertHasNoFormErrors()`, `published_at` not null).
  - `it('requires a verse key for tafsir')` and `it('rejects 115:1 and 1:8')`.
  - `it('requires button labels unless destination is none')`.
  - `it('stores an uploaded image on r2 as webp')` (`Storage::fake('r2')`, upload a PNG, key matches `/^announcements\/[0-9a-f]{64}\.webp$/`).
  - `it('rejects an SVG upload')`.
  - `it('does not reset published_at when republished')`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement the resource, the image store (used by the FileUpload's `saveUploadedFileUsing`) and the rule. Arabic and English fields in a Tabs component; `verse_key` visible only when `needsVerse()`.
- [ ] **Step 4:** Run → PASS; `composer qa` green.
- [ ] **Step 5:** Local check with real R2: create one announcement with an image in the local panel; open the returned `image_url` in the browser; delete it afterwards (and its R2 object).
- [ ] **Step 6:** Visual check against `AdminWhatsNewList` and `AdminWhatsNewEdit` frames.

### Task 5: App data layer (`whats-new`)

**Files:**
- Create: `apps/mobile/src/core/api/announcements.ts` — `getCurrentAnnouncement(): Promise<Announcement | null>` (204 → null; type `Announcement` from `@quran/api-contract`; path typed with `satisfies keyof paths`).
- Create: `apps/mobile/src/features/whats-new/destination.ts` — `announcementHref(destination: string, verseKey: string | null): Href | null` (`tafsir` → `/tafsir/${verseKey}`, `ayah` → `/ayah/${verseKey}`, others to their existing routes; unknown or missing verse → null).
- Create: `apps/mobile/src/features/whats-new/seen.ts` — `hasSeen(id: number): boolean`, `markSeen(id: number): void` (MMKV `whatsNew.seenIds`, last 50; add the key to `storageKeys`).
- Create: `apps/mobile/src/features/whats-new/store.ts` — Zustand `useAppPopupStore` with `forceUpdateVisible: boolean`, `setForceUpdateVisible(v: boolean)`.
- Create: `apps/mobile/src/features/whats-new/use-whats-new.ts` — `useWhatsNew(): { announcement: Announcement | null; close(): void }`.
- Modify: `apps/mobile/src/features/app-update/components/ForceUpdateGate.tsx` (sets `forceUpdateVisible` from `update !== null`).
- Test: colocated `*.test.ts(x)` for each file.

**Interfaces:**
- Produces: `useWhatsNew()` fetches on mount and on `AppState` `active`; returns the announcement only when `segments[0] === '(main)'`, `forceUpdateVisible` is false, not yet shown this session, and `!hasSeen(id)`; calls `markSeen(id)` as soon as it returns a non-null announcement. Network or parse failure → null, silently.

- [ ] **Step 1: Failing tests**
  - `destination.test.ts`: every enum value maps to a route that exists under `apps/mobile/app/` (assert against the file list); `announcementHref('tafsir', null)` → null; `announcementHref('future_thing', null)` → null (Review Focus 3).
  - `seen.test.ts`: `markSeen(1); hasSeen(1)` true; 51 ids keep the last 50.
  - `use-whats-new.test.tsx`: shows once and marks seen; returns null when seen (Review Focus 2); returns null on a non-main route; returns null while `forceUpdateVisible`; returns null offline (fetch rejects).
  - `announcements.test.ts`: 204 → null; 200 → parsed object.
- [ ] **Step 2:** Run Jest scoped (`--maxWorkers=2`) → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS; `npm run lint && npx tsc --noEmit`.

### Task 6: Popup UI and wiring

**Files:**
- Create: `apps/mobile/src/features/whats-new/components/WhatsNewDialog.tsx` — props `{ visible: boolean; title: string; body: string; imageUrl: string | null; primaryLabel: string | null; onPrimary(): void; onLater(): void; testID?: string }`.
- Create: `apps/mobile/src/features/whats-new/components/WhatsNewGate.tsx` — uses `useWhatsNew()`, picks `ar`/`en` by `i18n.language`, `announcementHref`, `router.push(href)` then `close()` on primary; `close()` on later.
- Modify: `apps/mobile/app/_layout.tsx` (render `<WhatsNewGate />` next to `<ForceUpdateGate />`, same condition).
- Modify: `apps/mobile/src/core/i18n/locales/ar.json`, `en.json` (`whatsNew.later` «لاحقًا» / "Later", `whatsNew.a11yImage`, `whatsNew.dialogLabel`).
- Test: `WhatsNewDialog.test.tsx`, `WhatsNewGate.test.tsx`.

- [ ] **Step 1: Failing tests**
  - Dialog: renders title, body, image; hides the primary button when `primaryLabel` is null (Review Focus 3); calls `onPrimary` / `onLater`; with fake timers, an image not loaded after 3000 ms shows the icon (Review Focus 4); `onError` shows the icon; RTL and LTR; accessibility: dialog role/label, buttons have labels; Reduce Motion fades instead of sliding.
  - Gate: picks Arabic or English text by language; primary navigates to the mapped route and closes; later closes.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement the dialog to match `WhatsNew` / `WhatsNewNoImage` / `WhatsNewEnglish` frames, using tokens via `useTheme()`, `useSlideUp()` for motion, `expo-image` or RN `Image` (whichever the app already uses).
- [ ] **Step 4:** Run → PASS; lint, tsc, `npx expo-doctor`.
- [ ] **Step 5:** Simulator check (iPhone 17 Pro, local API): create a published announcement in the local panel with an image and destination `tafsir` `1:2`; relaunch the app; screenshot; compare with the frames at 390 × 844; tap the button (tafsir of 1:2 opens); relaunch (no popup). Repeat in English. Delete the test announcement.

### Task 7: Release

- [ ] **Step 1:** `npx eas-cli fingerprint:compare` against the 1.0.5 store builds → must match (no native change). If not, stop and report.
- [ ] **Step 2:** Developer commits and pushes (Railway deploys the API: migration, panel, endpoint).
- [ ] **Step 3:** Developer adds Railway variables `ADMIN_EMAILS`, `R2_ACCESS_KEY_ID`, `R2_SECRET`, `R2_ACCOUNT_ID`; then `railway ssh -- php artisan taybah:admin <email>`; signs in at `https://app.taybah-app.com/admin` and sets up two-step login.
- [ ] **Step 4:** `curl -i https://app.taybah-app.com/api/v1/announcements/current` → 204.
- [ ] **Step 5:** OTA: `APP_VARIANT=production EXPO_PUBLIC_API_URL=https://app.taybah-app.com npx eas-cli update --channel production --environment production --message "What's new popup"` (on the developer's go).
