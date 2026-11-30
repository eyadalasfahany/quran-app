# Admin panel and «ما الجديد» (What's new) announcements — design

Date: 2026-11-30 · Status: design approved in conversation (developer, 30 Nov 2026); plan and ADR to follow.

## Intent

Taybah has no remote push (every notification is scheduled on the device; no push tokens exist). The developer wants to tell users about new features, such as the English tafsirs shipped on 30 Nov 2026, without a store release. The way: a polished «ما الجديد» popup in the app, whose content the developer writes in a web admin panel. The popup describes the new feature and has a button that takes the user straight to it.

The admin panel is a foundation: «What's new» is its first page; later pages (suggestions, daily hadith, reciters) slot into its sidebar.

## Goals

- A Filament admin panel at `app.taybah-app.com/admin`, English first, styled as Taybah.
- One admin (the developer), with two-step login.
- A «What's new» page in the panel's sidebar to create, edit, publish and unpublish announcements.
- An app popup that shows the newest published announcement the user hasn't seen, once, with a button that opens the announced feature.
- App side ships as an OTA update (no native change).

## Non-goals

- Remote push notifications (a separate, later project; needs a store build and an ADR).
- Accounts or sign-up for app users (ADR 0027 stays).
- Showing a backlog: a user who missed several announcements sees only the newest unseen one; older ones are skipped.
- A history screen of past announcements in the app (possible later).
- Targeting by platform, app version, country or language (one announcement goes to everyone).

## Anti-goals (would be a failure even if it works)

- The popup nags: more than one popup per launch, or the same announcement twice on a phone.
- The popup blocks the force-update popup or onboarding, or shows offline with a broken image.
- The panel is reachable without two-step login, or anything about app users becomes visible in it.
- Religious text is generated or edited through the panel (CLAUDE.md non-negotiable 6). Announcements are UI copy written by the developer.

## Constraints

- Laravel 13, PHP 8.5, Livewire 4.4 already installed (for Pulse). Filament 5 (content plan pins `filament/filament` 5.10.3 for the admin) runs on Livewire 4 and supports Laravel 13.
- Layering rules in `apps/api/CLAUDE.md` (Controller → FormRequest → Data → Service → Repository). Filament resources are the admin UI, not the public API; the public endpoint follows the layering.
- Endpoint change ships with its OpenAPI update and generated TS types (`npm run generate -w @quran/api-contract`).
- R2 credentials were added to the API env by the developer (30 Nov 2026). CI already writes to the same bucket (`quran`, public host `audio.taybah-app.com`).
- App: every UI component in its own file with a colocated test; screens compose; i18n strings only; frames drawn in `screens/frames/` first (frames are pre-approved, ADR 0087 flow); visual check on the iPhone 17 Pro simulator.
- Offline-first: the popup never blocks a tap and never waits on the network.

## Approaches considered (developer picked A)

- **A. Filament 5 (picked).** Free, already in the content plan, uses the installed Livewire 4. Resources give list/create/edit/delete, file upload and MFA out of the box. Themeable to Taybah's tokens and font.
- **B. Laravel Nova.** Paid, harder to restyle, against the content plan.
- **C. Hand-built Blade or Livewire pages.** Full control, but every form, list, upload and login is ours to build and test.

## Decided by the developer

- Filament 5 admin panel, **English first** (LTR). Arabic toggle offered by Claude as optional (Filament ships Arabic and RTL); developer accepted the playback containing it.
- One admin account (the developer), created by an artisan command; no sign-up page; two-step login with an authenticator app.
- Panel styled as Taybah: IBM Plex Sans Arabic, design-token greens and gold, token radii, the mosque logo on login and sidebar, light and dark.
- «What's new» is a sidebar page in the panel.
- Announcement fields: title and description in Arabic and English; optional image; button label in Arabic and English; button destination picked from a list of app screens, with an ayah field when the destination needs one; a published switch and optional start and end dates.
- The popup is separate from the force-update popup (ADR 0060, 0094) and has its own design. Buttons: the feature button and a fixed «لاحقًا» / «Later».
- Only the newest unseen announcement shows; once per announcement per phone; remembered on the device.

## Claude's calls (developer can change)

- **Data path:** a new public endpoint `GET /api/v1/announcements/current` returns the newest live announcement (or 204/null), rather than widening `/bootstrap`. Keeps the force-update call unchanged and cacheable separately. Cached with `ETag` and a short `max_age` (5 minutes).
- **Images (revised: developer added R2 keys):** uploaded from the panel to R2 through a Laravel `r2` S3 disk, under `announcements/<content-hash>.<ext>` (immutable, like the audio keys, ADR 0061), and served from `https://audio.taybah-app.com/announcements/...`. The endpoint returns that absolute URL. Max 2 MB, JPEG/PNG/WebP, one image per announcement. Env: `R2_ACCESS_KEY_ID`, `R2_SECRET`, `R2_ACCOUNT_ID` (endpoint `https://<account>.r2.cloudflarestorage.com`); bucket `quran` and public base `https://audio.taybah-app.com` as config defaults. `R2_API_TOKEN` is not used.
- **Destinations:** an enum shared by API and app, mapped to Expo Router paths in the app. First set: `tafsir` (needs ayah), `ayah` (needs ayah), `seerah`, `hadith`, `azkar`, `duas`, `prayer_guide`, `salah`, `daily_goals`, `reader_settings`, `discover`, `none` (button hidden, only «Later»). Unknown values from a newer server hide the button.
- **When the app checks:** on launch and on return to foreground, after the force-update check; never while onboarding or any modal or sheet is open; at most one popup per app session.
- **Seen state:** MMKV key holding the last seen announcement id; an announcement shows when its id is newer than that.
- **Admin model:** reuse the existing `users` table and `User` model (created by the default migration, unused by the app), with `canAccessPanel` limited to the configured admin email(s) from env (`ADMIN_EMAILS`). Horizon and Pulse gates can reuse the same list later.
- **Records:** ADR 0103 (admin panel and announcements; notes ADR 0027 still holds: no app-user accounts); spec §3 (structure), §9 (endpoint), §10 (admin auth), §12 (popup); content plan pins Filament.

## Look

- The popup is drawn as a frame first (`screens/frames/` new section or `home/`), Arabic and English, light and dark, compact and expanded, then built to match. Direction: a centred card on a dimmed backdrop, image on top (or the feature's icon when there is no image), title, description, the primary button in the brand green, «لاحقًا» as a text button. Motion from `src/core/theme/motion.ts` (`useSlideUp`, fades with Reduce Motion).
- The admin login and one list page are drawn as frames before theming Filament, so the Taybah look is approved like every other design.

## Left to the builder

- Filament theme mechanics (custom theme CSS via Vite vs. colour/font config only), as long as the result matches the frames.
- Exact table columns and indexes, model and Data class names.
- Whether the image field uses Filament's FileUpload on a private disk with a custom route, or a Spatie media package (no new package unless needed; prefer Filament's FileUpload).
- Test split between Pest feature tests (endpoint, image route, panel access) and Jest component tests (popup, its hook).

## Settled after the builder check (Claude's calls, 30 Nov 2026)

- **Host and sessions:** `/admin` on `app.taybah-app.com` is free (no route matches it; Horizon is `/horizon`, Pulse `/pulse`). The panel uses Laravel's `web` middleware group with the existing `database` session driver (the `sessions` table already exists). Trusted proxies cover Railway's TLS. No subdomain.
- **Admin account in production:** created with `railway ssh -- php artisan taybah:admin <email>` (the API container has a shell). The same command resets the password and clears two-step login, which is the recovery path. Filament's recovery codes are switched on too. No email password reset.
- **Access:** `canAccessPanel` checks `ADMIN_EMAILS` (env). The `users` table is otherwise unused by the app (only a health check reads it), so no DB flag. Login is rate-limited (Filament's built-in throttle). The panel sends `noindex`.
- **Image upload:** JPEG, PNG or WebP only (no SVG), at most 2 MB, re-encoded on upload (drops EXIF). Stored on R2 (see Images). If the image fails to load in the app within 3 s, the popup shows the feature icon instead; it never shows a broken image.
- **Order and seen state:** "newest" is by `starts_at`, falling back to `published_at` (set when the switch is first turned on), not the row id. The app keeps the **set** of seen announcement ids in MMKV, so an older announcement published later still shows once. Editing a seen announcement doesn't show it again. If the newest is unpublished, the endpoint returns the next live one, and it shows if unseen.
- **Marked as seen:** when the popup appears, so a force-quit never brings it back. Either button closes it.
- **When it may appear:** only when the current route is one of the five main tabs (the same `(main)` check the force-update popup uses), after the force-update check, and never alongside it.
- **Destinations:** the enum lives in the OpenAPI schema and generated TS types; the app maps each value to an existing route (`salah` → the Salah tab, `daily_goals` → `/daily-goals`, `reader_settings` → `/reader-settings`, `discover` → `/discover`, `tafsir`/`ayah` → the ayah sheet on that verse, tafsir tab for `tafsir`). The admin form validates the ayah as `surah:ayah` within 1–114 and the surah's ayah count; the app also ignores an invalid one and hides the button.
- **Theme:** ships themed in the first release (the developer asked for "our style"); frames first.
- **Rollout:** API first (migration, panel, endpoint), then the OTA. No feature flag: old apps ignore the endpoint. Tested on the iPhone 17 Pro simulator against the local API with a seeded announcement.

## Revision 1 (developer, 30 Nov 2026): one release, a list

- An announcement is a **release note with a list of items**, not a single feature.
  - Header: optional image (full width from the card's top edge, its lower 55% fading into the card), title (ar/en, ≤ 80), optional one-line intro (ar/en, ≤ 160).
  - Items: 1–6, ordered (Filament Repeater, reorderable). Each item: title (ar/en, ≤ 40), one line (ar/en, ≤ 120), destination (same enum) + `verse_key` when `tafsir`/`ayah`.
- The single-button fields (`body_*`, `button_label_*`, `destination`, `verse_key` on the announcement) are removed: nothing has shipped, so the create migration is edited in place (no extra migration).
- Popup: image + title (+ intro) on top; item rows (icon, bold title, one line, `›` when it has a destination); one button «حسنًا» / "OK" that closes. The list scrolls inside the card, and the button stays on the card.
- Row icon comes from its destination, reusing the Menu's icons (`none` → sparkles). There is no icon field.
- Tapping a row closes the popup and then opens its route (same close-then-push as before).
- «لاحقًا» is replaced by «حسنًا». Behaviour is unchanged: counted as seen when shown, never shown again on that phone.
- Response shape (`GET /announcements/current`, 200):
  `{ id, title: {ar,en}, intro: {ar,en} | null, image_url: string|null, items: [{ title: {ar,en}, body: {ar,en}, destination: AnnouncementDestination, verse_key: string|null }] }`.
  204 when nothing is live. Contract names: `AnnouncementResource`, `AnnouncementItemResource`, `AnnouncementDestination`.
