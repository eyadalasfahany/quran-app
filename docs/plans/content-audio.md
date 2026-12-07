# Audio for Azkar, Duas and Hadith, handled the way the Quran is — plan

Date: 5 Dec 2026 · Status: **accepted** (developer, 5 Dec 2026: «do recommended in all») · Branch: `ft/content-audio` (from `main`, local only) · ADR: `docs/adr/0106-content-audio.md` (accepted).
Agents write no religious text: fixtures use marked placeholders (`.claude/agent-rules.md`).

## Goal

Azkar, Duas and Hadith play audio with the same experience as the Quran: choose a reciter, play and follow the text, keep playing in the background and on the lock screen, download for offline, and use the same player design. Non-negotiable 6 holds: no TTS and no generated religious audio. Only licensed human recordings ship.

## Where things stand (read 5 Dec 2026)

| Content | Audio today | Source and rules | Store |
| --- | --- | --- | --- |
| Quran | Full: many reciters, per-surah download, mini player, full player, lock screen, ayah highlight and follow, repeat, sleep timer, speed | QF CDN (ADR 0008), MP3Quran and Way2Quran on R2 (ADR 0061, 0074), timings (ADR 0060) | `features/audio/playerStore` |
| Azkar (Hisn, OpenDua) | 241 of 249 entries, **one reciter** (Muhammad Jumah). Queue, repetition by count, sleep timer, full player, lock screen (play and pause only), file-backed download | ADR 0040, 0047. Files on the Railway volume, served by `GET /api/v1/azkar/audio/{version}/{file}` | `features/azkar/audio/azkarPlayerStore` |
| Duas: Hisn duas | Play through the Azkar player | ADR 0092 decision 3 | `azkarPlayerStore` |
| Duas: Quranic duas | Play the verse range with the Quran player | ADR 0092 decision 3, `docs/plans/quran-dua-playback.md` | `playerStore` |
| Duas v2: IslamicAPI and Sunnah.com prophetic duas | **None** | ADR 0105: "Audio: none from B or C" | — |
| Duas: HadeethEnc prophetic duas | **None** | ADR 0055 §3: no licensed recording | — |
| Hadith (ten collections) | **None** | ADR 0042, 0076. No recording source | — |
| «أدعيتي» | None, ever (ADR 0055 §4) | — | — |

So the work is three different sizes:

1. **Azkar:** add reciters and close the gaps with the Quran player. Source work is small if a second licensed recitation exists.
2. **Duas prophetic (v2 and HadeethEnc):** no audio and no known source.
3. **Hadith:** no audio and no known source. The size is large: Bukhari alone has about 7,563 hadith.

## The blocker: licensed recordings

A search on 5 Dec 2026 found no hadith or dua recording with a clear reuse licence. Quran recitation grants (Islamic Network, the King Fahd Complex) cover the Quran only. The Bukhari audio found online is sold as apps or audiobooks, and some of it is AI-narrated, which non-negotiable 6 rules out. `docs/content-plan.md` makes licensing binding, so **no code for 2 or 3 starts before step 0 names a source with written rights.**

Candidates to ask, in order of likely fit:

| Candidate | What to ask | Why |
| --- | --- | --- |
| MP3Quran.net | Does the written grant (ADR 0061) cover non-Quran recordings, and do they hold adhkar or hadith recordings? | An existing grant and an existing R2 pipeline |
| OpenDua | Is there a second reciter, or any hadith or dua recordings beyond Hisn v0.0.2? | Already the Azkar source (ADR 0040) |
| HadeethEnc (Rowad) | Do they publish or plan Arabic audio for their hadith? | Already the HadeethEnc dua source; ADR 0055 §3 leaves the door open |
| IslamHouse | Licence terms for their adhkar and hadith audio (for example, recitations of the Arba'in) | Large Arabic audio library; terms not checked |
| A commissioned recording | Cost and terms for one reciter recording the shipped Duas and selected collections | The only path with certain rights; a developer decision |

What a source must give before import: written permission to (a) host the files ourselves, (b) allow offline download, (c) show the reciter's name. Also: one file per item, mapped to our keys (entry, dua or hadith number), and a manifest that can be pinned with SHA-256 (the ADR 0040 pattern).

## How it is built: reuse, not a new player

- **One content-audio engine.** Generalize the Azkar engine (`features/azkar/audio`: queue, playback, sleep timer, file-download port) into a shared `features/content-audio`. Azkar, Duas and Hadith are scopes of it. The Quran `playerStore` stays separate (ADR 0047: a Quran play stops content audio, never the reverse).
  - Azkar keeps repetition by count (ADR 0047).
  - Duas plays once per dua, then advances in the list.
  - Hadith plays like the Quran: «play from here», then auto-advance through the book, with the current hadith highlighted and followed on screen.
- **Same server pattern.** One manifest per source and reciter, committed and SHA-256-pinned; an import command that writes recording rows only when the file is present at the manifest size; fail-closed pack builds (`AzkarAudioReadiness`). Files go to R2 bucket `quran` under a new prefix on `audio.taybah-app.com` (ADR 0061, 0074), not the Railway volume, because hadith audio is too large for it. Moving the Azkar files to R2 is a separate, optional step.
- **Pack, not live API.** Recording rows (item key, reciter, file, size, duration, SHA-256) ship in each feature's pack (`azkar`, `duas`, `hadith`). The app calls only our API and our audio host (non-negotiable 2).
- **Downloads.** Reuse the file-backed `AzkarDownloadPort` pattern: per topic or session for Azkar, per group for Duas, per book for Hadith. Shown in the existing Downloads screen (`features/downloads`). No `user.db` change.
- **Player UI.** Reuse the Mushaf player components (`PlayerTransport`, `PlayerIconButton`, `useSeekDrag`). This also closes the open rows of ADR 0047's «Same line» table. Reciter picker reuses the Quran reciter list components.
- **Lock screen.** Title is the item (dhikr, dua, or book and hadith number), artist is the reciter, artwork is the app icon. Next and previous move through the queue (today's Azkar lock screen has play and pause only).

## Steps

Each step is one reviewable change and runs the checks for every app it touches (CLAUDE.md «Commands»). Implementation goes to Haiku implementers through `taybah-tasks` briefs; the orchestrator reviews against the spec and the frames.

### Step 0 — Developer (no code)
- Answer the open questions below.
- Send the rights requests in «The blocker» table. File each answer beside ADR 0040's.
- Steps 1–4 (Azkar) can start once a second Azkar reciter is licensed, or now if the developer wants the engine and UI work done with the one existing reciter. Steps 5–8 wait for their source.

### Step 1 — ADR and spec (docs)
- ADR 0106: sources and rights, hosting on R2, the shared engine, the store boundaries, and which content gets audio. Amends ADR 0047, 0055 §3 and 0105 «Audio». Spec §12 gets a «Content audio» paragraph; the content plan gets the source rows.

### Step 2 — Shared content-audio engine (app, refactor only)
- Move `features/azkar/audio` engine code to `features/content-audio` with a scope parameter. Azkar behaviour stays the same; existing tests move with the code and still pass. No UI change.

### Step 3 — Azkar reciters (API + app)
- API: `azkar_audio_reciters` and a reciter column on recording rows; manifest per reciter; the pack lists reciters. Contract and types updated if an endpoint changes.
- App: reciter picker in the Azkar player and settings, reusing the Quran reciter list. Per-reciter downloads. Frames first (step 4).

### Step 3b — Azkar files to R2 (API + infra)
- Copy the OpenDua files to R2 under their own prefix, verify each SHA-256 against the pinned manifest, switch the recording URLs to `audio.taybah-app.com`, then remove the volume copy in a later, reviewed change.

### Step 4 — Frames (design, before steps 3, 6 and 8 UI)
- Draw in `screens/frames/`: the content player (dark player surface, same as `Player`), reciter picker, the Hadith reader with the playing hadith highlighted, the download rows. Each new caption carries «(بانتظار الموافقة)» (ADR 0087). Also: the developer decides ADR 0047's open «Same line» rows.

### Step 5 — Duas audio import (API), after its source is licensed
- Manifest, import and pack rows for prophetic duas (v2 allow-list keys and HadeethEnc ids). Only items on the reviewed allow-list get audio.

### Step 6 — Duas audio in the app
- Play control on `DuaSourcedDetailScreen` and `DuaHadithDetailScreen`; group play with auto-advance; downloads per group.

### Step 7 — Hadith audio import (API), after its source is licensed
- Manifest and recording rows keyed by collection and hadith number, a size check per book, R2 sync and verify commands (the `SyncAzkarAudioCommand` and `VerifyAzkarAudioCommand` pattern).

### Step 8 — Hadith audio in the app
- «Play from here» on a hadith, auto-advance through the book, highlight and follow the current hadith, mini player while browsing Hadith (ADR 0059 rule extended), per-book downloads, lock screen.

### Step 9 — Review and release
- Visual check against the frames on the iPhone 17 simulator (CLAUDE.md «Visual check»). `npx eas-cli fingerprint:compare` before release: steps 2–8 should need no native change (expo-audio is already installed), so OTA (`eas update --channel production`) applies. Stop and report if the fingerprint differs.

## Decisions (developer, 5 Dec 2026: «do recommended in all»)

1. **Scope:** Azkar first (steps 2–4), then Duas and Hadith when their source is licensed.
2. **Sources:** rights requests to all four candidates; drafts in `content-audio/requests.md`, sent by the developer. A commissioned recording is the fallback, decided separately with its cost.
3. **Hadith size:** a first set (proposed: الأربعون النووية and رياض الصالحين), not all ten collections at once.
4. **Hosting:** new audio on R2. Azkar's OpenDua files move from the Railway volume to R2 in their own step (step 3b); the volume copy is removed only after the R2 copy is verified.
5. **Player surface:** the dark Mushaf player surface for all content audio. This decides ADR 0047's open «Same line» rows.
6. **Missing recordings:** no audio control on the item, and group play skips it silently.

## Status (5 Dec 2026)
- Step 0: decisions recorded above. Rights requests drafted, **not sent** (developer sends them).
- Step 1 done: ADR 0106 accepted; spec §12 «Content audio» paragraph added. The content plan gets source rows once a source answers.
- **Order changed (5 Dec 2026):** steps 2 and 3 wait. The shared engine has no second user until a Duas or Hadith source answers, and OpenDua has one reciter, so building them now would be code for later. Step 2 starts with the first licensed source; step 3 with a second Azkar reciter.
- Step 4 (Azkar part): frame `AzkarPlayerMushafLine` drawn, «(بانتظار الموافقة)». Review: `design/azkar/AzkarPlayerMushafLine/index.html?theme=both&dir=rtl&sizes=compact%2Cmedium%2Cexpanded%2Clandscape`. Once approved it replaces `AzkarPlayer` and `AzkarPlayerDark`, and the app change (`AzkarPlayerScreen` on `PlayerHost` components) gets a brief.
- Step 3b facts, checked locally on 5 Dec 2026 (nothing run against Railway or R2):
  - Every Azkar audio byte in production comes from repo commands: `azkar:setup` runs `azkar:audio-sync` (downloads from `audio.opendua.org`, checks each file against the committed manifest `resources/azkar/audio/hisn-0.0.2.manifest.json`, SHA-256 pinned in `config/azkar.php`), then `azkar:audio-verify`, `azkar:import` and `content:ensure-packs`. So R2 can be filled from the same source, with no copy from the Railway volume.
  - Local: `azkar:audio-verify --full` passes, 246 shipped, 246 verified, 0 missing, 0 wrong hash. 246 files, 61,567,318 bytes, in `storage/app/private/azkar-audio/0.0.2/`. Local `azkar_recordings` has 246 rows.
  - **Docs drift:** `docs/runbooks/railway-release.md` and `local-setup.md` still say 241 (or 238) recordings; the code ships 246 (likely the five entries ADR 0093 restored). Fix the runbooks in step 3b.
  - Rows store `remote_url` as `/api/v1/azkar/audio/0.0.2/<file>` (`AzkarTransformer.php:830`). The app's `resolveAudioUrl` already passes absolute `https` URLs through, so switching to `https://audio.taybah-app.com/azkar/0.0.2/<file>` needs no app change and no OTA.
  - R2 uploads run only from manual GitHub Actions workflows with the `production` environment keys (`add-reciter.yml`, `upload-prayer-guide.yml`). Step 3b adds `upload-azkar-audio.yml` on that pattern: run `azkar:audio-sync` on the runner, then upload to `azkar/0.0.2/` with immutable keys. The developer triggers it. Then the API change (URL base in config, test), a deploy, and a later reviewed change to drop the volume copy.
- Next: step 3b brief.

## Not in scope
- TTS or generated audio of any religious text (non-negotiable 6).
- Audio for «أدعيتي» (ADR 0055 §4) and the 99 Names (ADR 0055 §5, separate follow-up).
- Any recording without written rights, even if it is free to listen to online.
- Changes to the Quran player and `playerStore`.
