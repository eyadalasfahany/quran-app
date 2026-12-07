# 0106 — Content audio: Azkar reciters, Duas and Hadith, played the way the Quran is

Date: 2026-12-05 · Status: accepted (developer, 5 Dec 2026: «do recommended in all») · Amends ADR 0047 (the engine moves to a shared module; the «Same line» open rows are decided), ADR 0055 §3 and ADR 0105 «Audio» (prophetic duas may get audio once a licensed source exists) · Plan: `docs/plans/content-audio.md` · Spec §12 «Content audio» cites this ADR

## Context

The Quran has full audio: reciters, downloads, mini and full player, lock screen, ayah follow, repeat, sleep timer. Azkar has one licensed reciter (ADR 0040, 0047). Hisn duas and Quranic duas already play (ADR 0092). Prophetic duas (HadeethEnc, Duas v2) and every hadith collection have no audio, because no recording with reuse rights was found (search of 5 Dec 2026: Quran grants cover the Quran only; hadith audio found online is sold, and some of it is AI-narrated). The developer wants all three to play the way the Quran does.

## Decision

1. **Only licensed human recordings.** No TTS and no generated audio (non-negotiable 6). A source ships only with written permission to host the files ourselves, allow offline download, and show the reciter's name. The answers are filed beside ADR 0040's.
2. **Order: Azkar first.** Azkar reciters and the shared engine come first, because Azkar already has a source. Duas and Hadith wait for their source (plan step 0).
3. **Rights requests.** Taybah asks MP3Quran.net, OpenDua, HadeethEnc and IslamHouse (drafts in `docs/plans/content-audio/requests.md`; the developer sends them). A commissioned recording is the fallback if all four refuse or have nothing; it is a separate developer decision with its cost.
4. **Hadith starts small.** The first hadith audio covers a first set (proposed: الأربعون النووية and رياض الصالحين) if a source has it, not all ten collections at once. Each collection that gets audio is complete or shows no audio control for the items without a recording.
5. **Hosting on R2.** New audio goes to R2 bucket `quran` under its own prefix on `audio.taybah-app.com` (ADR 0061, 0074). The OpenDua Azkar files move from the Railway volume to R2 in their own step; the volume copy is removed only after the R2 copy is verified.
6. **One shared engine.** The Azkar engine (`features/azkar/audio`) moves to `features/content-audio` with a scope: `azkar` (repetition by count, ADR 0047), `duas` (once per dua, then the next), `hadith` (play from here, auto-advance through the book, highlight and follow). The Quran `playerStore` stays separate: a Quran play stops content audio, never the reverse.
7. **Dark player surface.** The full content player uses the Mushaf player surface and components (`PlayerTransport`, `PlayerIconButton`, `playerBg`, `playerLine`, `playerMuted`). This decides ADR 0047's open «Same line» rows: they match the Mushaf player. Frames first (ADR 0087).
8. **Missing recordings.** An item without a recording shows no audio control (ADR 0031 §8), and group play skips it silently, as Azkar does now.
9. **Lock screen.** Title is the item, artist is the reciter, artwork is the app icon. Next and previous move through the queue.

## Consequences

- Recording rows (item key, reciter, file, size, duration, SHA-256) ship in the `azkar`, `duas` and `hadith` packs. The app calls only our API and our audio host (non-negotiable 2).
- Downloads use the file-backed port pattern (per topic, per group, per book) and appear in the Downloads screen. No `user.db` change.
- No new package is expected (`expo-audio` is installed), so releases stay OTA. Each release checks the fingerprint first.
- Rollback for a source: remove its manifest and recording rows in a reviewed change; the next pack carries none and the audio host serves nothing for it.
