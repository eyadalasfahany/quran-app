# Itqan (Fanar) recitations on R2: plan

Status: **draft, 18 Dec 2026, nothing built.** Waits for the developer to accept `docs/adr/0124-itqan-recitations-hosted-on-r2.md` and answer the open questions below. Planner's draft; no code, and no edit to `CLAUDE.md`, the spec or the content plan has been made.

## Developer decisions, 18 Dec 2026

Earlier (coordinator brief): copy every file once to `audio.taybah-app.com`; all riwayat ship; the recitations without Itqan timings are timed by `tools/recitation-align` under the ADR 0060 gate.

Answers to the planner's first five questions (developer, 18 Dec 2026, in the main session):

1. **No audio-only stage.** Every riwayah ships highlighted: each non-Hafs recitation is timed and highlighted in its own riwayah's ayah numbering, on its own riwayah's text.
2. **ADR 0060 and ADR 0077 amendments approved:** a recitation may ship untimed where needed; the quality mode extends to Itqan. Exact text: ADR 0124, Consequences.
3. **Reader: offer that riwayah's mushaf.** Selecting a non-Hafs recitation offers its mushaf; highlighting runs on that mushaf.
4. **Reciter picker grouped by riwayah** (new design, ADR 0087).
5. **The jam' recitations (18, 20, 26, 29, 34) are held back.** 72 recitations ship.

## Rests on

- ADR 0061, 0074, 0077, 0060, 0062, 0052, 0090 (decision 12, items 12–17), 0100 (draft), 0123, 0087.
- Spec §5 (lines 312–318, 367), §6 (line 399), §7, §12 (lines 695–790, esp. 456, 712, 781), §14.
- Code read: `apps/api/app/Domains/Content/Mp3Quran/{ReciterSource,Mp3QuranFileId,Mp3QuranManifest}.php`, `Services/Mp3QuranImporter.php`, `Console/ImportWay2QuranCommand.php`, `Enums/TaybahTimingKind.php`, `Packs/PackSchema.php` (`VERSION = 1`, `SVG_MUSHAF_VERSION = 2`), `config/quran.php` lines 100–135, `tools/mp3quran-ingest/mp3quran_ingest/sources.py`, the structure of `way2quran.py`, `tools/recitation-align/README.md`, `.github/workflows/add-reciter.yml` (outline), `apps/mobile/src/features/audio/data/timings.ts` (timings are read by `verse_id`), `SourcesScreen.tsx` (array `SOURCES`).
- Itqan API read by the planner on 18 Dec 2026: `GET /packages/` (34 packages), `/packages/resolve/{slug}/?version=1.0.0` (the `version` query is required), `GET /cms-api/assets/{150,152,143}/`. Raw files: `C:\Users\Asus\AppData\Local\Temp\claude\s\089008848496\scratchpad\itqan\packages.json`, `res_*.json`, `asset_150.json`, `asset_152.json`, `a143.json`.
- Not read, to read when a step needs them: `tools/r2-copy-worker/src/index.ts`, `docs/plans/downloads-storage.md`, GitHub's runner limits, the quran-text repository itself (everything about it below is from `step-14-riwayah-word-boxes.md` and ADR 0100).

## What the catalogue says

72 ship; 5 are held. Counted by the planner from `cat.txt` and `sizes.json`.

| Group | Recitations | Tracks | GB | Text for the aligner | Mushaf (Madinah SVG packs) |
| --- | --- | --- | --- | --- | --- |
| Hafs | 40 | 4,560 | 68.0 | Tanzil (the app's) | Hafs, approved |
| Shu'bah (33, 156) | 2 | 228 | 3.7 | quran-text `shubah`; numbering equals Hafs | approved |
| Warsh (17, 159, 160) | 3 | 342 | 5.4 | quran-text `warsh`; 6,214 ayahs | approved |
| Qalun (19, 21, 22, 154, 169) | 5 | 534 | 9.1 | quran-text `qalun`; 6,214 ayahs | approved |
| al-Duri 'an Abi 'Amr (27, 28, 167, 198) | 4 | 419 | 7.4 | quran-text `duri`; numbering unresolved | hidden |
| **No text source** (below) | 18 | 1,947 | 30.6 | **none** | none |
| **Shipping (ingestible) total** | **72** | **8,030** | **124.3** | | |
| Held (jam': 18, 20, 26, 29, 34) | 5 | 570 | 12.3 | | |

(The 18 no-text-source recitations are counted inside the 72: 2 + 2 + 2 + 12 recitations. Ingestible now without them: 54 recitations, 93.7 GB.)

- Timed by Itqan: 33 Hafs. Untimed Hafs: 12, 31, 32, 127, 131, 135, 153 (9.7 GB). Recitation 12 declares ayah timings but has none on any track.
- Partial recitations: 157 (12 surahs), 167 and 169 (78), 27 and 162 (113), 176 (112).
- Several recitations of one reciter and riwayah differ by wajh, and Itqan's `name` field says which (17/159/160 Warsh; 19/21/22/154/169 Qalun; 27/28/167/198 al-Duri; 31/32/153 Hafs).
- Qualities: `default` except 11 (`128kbps`), 131 (`128kbps-1`), 190 (only `192kbps-with-effects`).
- Overlaps with QF to check: 131 Minshawi, 132 Husary, 135 Abdul Basit, possibly 133 and 134.

## Where each riwayah's text comes from (answer to the coordinator's question)

| Source | What it gives | Riwayat covered |
| --- | --- | --- |
| Tanzil (in the app, non-negotiable 1) | Hafs text, 6,236 ayahs | Hafs |
| quran-text `7bdefdea` (CC BY 4.0; King Fahd Complex v3.0 text; per word: surah, ayah, position, page, line) | the riwayah's own text and ayah division | Shu'bah, Warsh, Qalun, al-Duri (`step-14` line 23, ADR 0100) |
| Itqan packages | **no text** for any riwayah. Mushaf packages (`madinah-mushaf-warsh/qalun/shubah/duri`) are zips of the Complex's vector print files with no layout or ayah data. Font packages exist for Hafs, Warsh, Qaloun, Shubah, Duri and Susi (fonts, not text). | none |
| Madinah SVG data (ADR 0090) | artwork, ayah polygons and approved word boxes in each riwayah's own numbering | Hafs, Shu'bah, Warsh, Qalun (al-Duri hidden). Polygons and boxes carry no text. |
| Nothing in hand | | **al-Susi (30, 155), al-Bazzi (24, 166), Qunbul (25, 161), Khalaf (157), Khallad (158), Hisham (162), Ibn Dhakwan (176), Ibn Wardan (163), Ibn Jammaz (164), Ruways (170), Rawh (171), Ishaq (172), Idris (173), al-Duri 'an al-Kisa'i (174), Abu al-Harith (175)** |

The coordinator's list is confirmed (14 riwayat) with **one addition: al-Susi.** Itqan has a Susi font and quran-text has a counting called Susi (its al-Duri artwork matches it, ADR 0100 line 9) but no Susi text file. Older unlicensed Susi, Bazzi and Qunbul text exists in `thetruetruth/quran-data-kfgqpc` (no licence, `step-14` line 45); step 14 rejected it. Result: 15 riwayat, 18 recitations, 30.6 GB, and none of them has a mushaf either. al-Duri 'an Abi 'Amr is not on this list: its text exists, but it is blocked by the numbering decision.

## Itqan packages: licence and version (read 18 Dec 2026)

- Assets 150 (Warsh mushaf), 152 (al-Duri mushaf), 143 (Susi font): licence `CC-BY-NC-ND`, `is_open_access: true`, version 1.0.0, publisher id 7 (King Fahd Glorious Qur'an Printing Complex). The other riwayah mushaf and font packages are the same publisher and version 1.0.0 per `GET /packages/`; their licence was not read one by one (step 0).
- **Not used by this plan.** The mushaf zips have no ayah or word regions, so highlighting cannot run on them. The Madinah SVG packs are approved for four riwayat. The fonts are needed only to show riwayah text in Reading and Focus (ADR 0100, still a draft). Observation for ADR 0100, not decided here: the font packages carry an explicit CC-BY-NC-ND licence label from the Complex via Itqan, which bears on that ADR's EULA reading.
- `docs/content-plan.md` should record them as "seen, not used" with the asset ids (ADR 0124 Consequences). There is no `quran-pm` file in the repo (grep, 18 Dec 2026).
- **Itqan is not QF.** Non-negotiable 3 and the QF credential rule do not apply. Non-negotiable 1 does: the aligner reads Tanzil and quran-text and writes nothing back; only the derived matching key is normalised (ADR 0077 decision 2).

## Blocker: riwayat with no text source

18 recitations (15 riwayat) cannot be timed in their own numbering because there is no text to align against, and no mushaf to highlight on. The plan does not invent text and does not take unlicensed text.

Proposed resolution (developer decides, N1): **hold them.** They are not ingested (30.6 GB not copied) and not released. Two routes can lift the hold, neither in this plan: the developer asks the Complex for its text and numbering of those narrations (the Complex publishes a Susi font, so it holds an encoded text), or a licensed text source is found. If a source arrives, each riwayah then needs its ayah division, a mushaf, an aligner calibration, and a row in `riwayah_key`; that is a new plan. Audio-only is not offered, because decision 5 forbids it.

al-Duri 'an Abi 'Amr (4 recitations) has the same hold until the developer picks al-Duri's numbering (`madinah-svg-mushaf/step-14` options a, b, c) and its mushaf is unhidden.

## Timing storage (riwayah-scoped ayah key)

Why: timings are read by `verse_id` (`timings.ts`; spec §5 lines 314, 316; §6 line 399), and a Hafs `verse_id` cannot name a Warsh or Qalun ayah. Warsh and Qalun count 6,214 ayahs against Hafs 6,236 (59 split, 155 merged, 2 shifted; Fatiha's basmala is unnumbered, `1:0`); Shu'bah equals Hafs.

Proposal (ADR 0124 decision 12):

| Layer | Change |
| --- | --- |
| MySQL | `recitations.riwayah_key varchar(16) null`; new `taybah_riwayah_timings (recitation_id, chapter_id, ayah, start_ms, end_ms, segments json null)`, PK (`recitation_id`, `chapter_id`, `ayah`); `taybah_timing_sets` unchanged |
| Timing files | `apps/api/resources/recitation-timings/itqan/{recitation_id}/{NNN}.json` carry `riwayah_key` and riwayah `ayah`; `TaybahTimingKind::Itqan`, source `itqan_published` (Hafs published timings) or `aligner` |
| Pack | recitation packs gain table `riwayah_timings (audio_file_id, ayah, start_ms, end_ms, segments)`, PK (`audio_file_id`, `ayah`), and `riwayah_key` on `recitations`. `recitation_timings` is unchanged |
| Device | `content.db` migration (Drizzle, `apps/mobile/src/core/db/content/migrations`); `timings.ts` gets a reader by `(audio_file_id, ayah)`; `active-ayah.ts` yields `{surah, ayah}` for a riwayah recitation. Highlighting joins the riwayah mushaf pack's own regions on (surah, ayah) |
| Version | additive; decide whether it needs its own pack version constant like `SVG_MUSHAF_VERSION` (step 2) |

Rules: a Taybah set matching the file's `audio_url` wins (ADR 0060 decision 5); no QF fallback exists. Word segments use quran-text's `position_in_ayah`, the same positions as the approved word boxes (`step-14` line 70), not QF's. Ayah-level highlight first; word-level only if the gate holds. Shu'bah may use this table too (N8).

**Sections to update on acceptance:** spec §5 (lines 312, 315, 316, 318), §6 (line 399), §7, §9 (pack contract), §12 line 781 and the reader and picker text; `docs/content-plan.md`; ADR 0090 item 12 note.

**Sync and packs.** No user-data sync changes: recitation packs are content (ADR 0044 pack build, `ResourceContentChanged`). §11 sync cases do not apply; the marks per riwayah are the Madinah plan's step 9. A resource version bump delivers new timings to devices as for MP3Quran. An app without `riwayah_timings` plays a non-Hafs recitation without highlight: **the app release must precede the first non-Hafs release.** The mushaf offer reuses the per-riwayah mushaf packs (about 42 MB for Warsh and 44 MB for Qalun, spec line 456).

**Switching reciter across riwayat.** ADR 0062 decision 6 carries "the start of the current ayah"; across riwayat that needs the ayah map (quran-text `ayah-map.csv`, not shipped; Madinah step 15, open question D6). Until it exists a switch between a Hafs and a non-Hafs recitation starts at the surah's beginning (the ADR 0062 fallback). Between two recitations of one riwayah the ayah carries over.

**Tests (spec §14).** API: migration and models; importer writes `riwayah_key` and reads `qirat` from the manifest; the timing importer stores rows keyed by the riwayah ayah, checks that the ayah count equals the riwayah's count for the surah (from the pinned quran-text file), accepts `ayah 0` only for an unnumbered basmala, is idempotent, drops a set whose audio sha256 changed; the pack builder emits `riwayah_timings` only for non-Hafs and leaves Hafs packs byte-identical (digest test); pack schema test. Mobile: migration test, reader test (keys, missing surah, `timingsFitAudio`-style bounds), `active-ayah` for a riwayah recitation, the highlight joins the mushaf regions for Warsh and Qalun fixtures (marked placeholders, no Quran text), RTL and accessibility on every new component.

## Steps, in release waves

**Wave 1 = the 40 Hafs recitations.** They need no new schema, no riwayah text and no mushaf, so they do not wait for the non-Hafs work. Answer 1 says nothing against shipping them first; N4 asks the developer to confirm.

**Wave 2 = Shu'bah (2), Warsh (3), Qalun (5): 10 recitations.** Wave 3 = al-Duri (4), after the numbering decision. Held: 18 without text, 5 jam'.

### Common

**0. Read-only spike (planner or Sonnet; appends a note here, no repo change).**
- Itqan API: `/recitations/{id}/versions/`; per publisher one recitation: sha256 and size against a real download, `generated: false` for the quality to copy, `Accept-Language` names, rate limits with and without a key, whether `ayahs_timings` start ayah 1 at the audio start; the licence of every riwayah mushaf and font asset.
- Mobile: what plays when a recitation has no timings for a surah; where highlight reads `activeAyah`.
- Overlap by name with QF, MP3Quran and Way2Quran.
- Whether the aligner's two models (Tarteel Whisper base-ar-quran, wav2vec2 Arabic; ADR 0060) handle Warsh and Qalun recitation at all: align one Warsh surah (recitation 17) against quran-text `warsh` and look at confidence. **This decides whether wave 2 is feasible.**

**1. Accept ADR 0124; paste the amendments into ADR 0060 and 0077; make the doc edits (developer).** Not before N1–N4 are answered.

**D1. Design: reciter picker grouped by riwayah (ADR 0087).** Draw the frame(s) in `screens/frames/<section>/<FrameId>.html` (the section of the existing reciter frames from ADR 0062: `PlayerReciters`, `ReciterSurahsUnavailable`; find it in step 0), the new design's `gx-fig` caption in `screens/index.html` carries «(بانتظار الموافقة)». Cover: the Listen reciter list grouped by riwayah (Hafs first, then the others), search, a reciter with several recitations (name plus Itqan's wajh line), partial-recording and unavailable states, and the full player's «القرّاء» list (ADR 0062 decision 5 fits four rows; with up to 72 more it needs grouping or a "see all" row: the design must answer it). Rebuild: `python3 design/screens/scripts/build.py && python3 design/scripts/build_reference.py`. Review link to hand over: `design/<stack>/<Screen>/index.html?theme=both&dir=both&sizes=compact%2Cmedium%2Cexpanded%2Clandscape`. Never hand-edit `design/`. **No picker code before approval.**

**D2. Design: the mushaf offer (ADR 0087).** Frames: the offer when a non-Hafs recitation is selected (riwayah name, mushaf pack size, «تنزيل وفتح المصحف»), the download state, the declined state's note (N5), and the return to the chosen mushaf when playback stops (ADR 0090 decision 12). The Itqan credit on Sources needs a frame unless the developer waives it again (ADR 0074 did).

### Wave 1: Hafs

**2. Generalise the source profile (API).** `ReciterSource::itqan()` (code `itqan`, prefix `audio/itqan/`, base `1_500_000_000`, config keys `quran.itqan_*`); `qirat` from the manifest riwayah instead of the constant; the hide rule applies duplicates and released lists together; `ImportItqanCommand` (copy of `ImportWay2QuranCommand`); seed the `itqan` source; migration for `recitations.riwayah_key` (nullable; existing rows `hafs`) is made here so Wave 2 does not need it again. Tests: every existing MP3Quran and Way2Quran importer, manifest and file-id test passes unchanged; file id 198/114 is 1,500,198,114; the three ranges never overlap; wrong `source` refused; duplicate hidden `duplicate_of_qf:N`; unreleased `held`; second import writes nothing; partial recitation lists its missing surahs; `qirat` equals the manifest's riwayah. Gate: `composer qa`.

**3. Ingest adapter and lister (Python).** `itqan.py` (`ItqanSource` for the protocol in `sources.py`), `itqan_recitations.json`, `itqan-ingest list`; verify sha256 and size on download; refuse `--via worker`; the key, if any, only from the environment and never logged; User-Agent without personal data. Tests: parse good and bad documents; duplicate keys refused; sha256 mismatch refused; the key's 16 hex digits equal the first 16 of Itqan's sha256; the merge refuses a missing listed surah.

**4. Pilot: one small timed Hafs recitation**, dry run, `--upload`, `itqan:import` locally hidden; check R2 headers, a Range request, an offline download against `size_bytes`.

**5. Itqan timings into Taybah's format.** `TaybahTimingKind::Itqan`, source `itqan_published`; converter and the gate of ADR 0124 decision 13; a surah that fails goes to the aligner or plays without highlight. Tests as in "Timing storage" for the Hafs table: ayah count equals the chapter's, monotonic, last end within the measured duration, ayah 1 rewritten to 0, sha change drops the set, idempotent, recitation 12 yields no set.

**6. Workflow.** `add-reciter.yml` gets `source: itqan` (chunks as Way2Quran; `R2_*` and `ITQAN_API_KEY` only in the `taybah-app / production` environment; PR only). Extend the quality mode guard to Itqan (ADR 0077 amendment a, applied in `tools/recitation-align`). Tests: `ci_plan.py` refuses a held or complete recitation; the quality flag is refused for `mp3quran` and accepted for `itqan`.

**7. Copy the 33 timed Hafs recitations** in batches (hidden). **8. Align the 7 untimed Hafs recitations** (12, 31, 32, 127, 131, 135, 153) in quality mode against Tanzil. Compute: ADR 0060 measured about 3 minutes of M1 CPU for one 24-ayah surah, about 0.3 of real time; at about 28 hours a recitation (planner's estimate) that is roughly 8 CPU-hours each, 56 for these seven; step 0 measures it.

**9. App: Sources credit and the grouped picker** (after D1): `SOURCES` gets `{ key: 'itqan', url: 'https://cms.itqan.dev' }`, strings in `ar.json` and `en.json` (an Itqan string for word meanings already exists, `en.json` line 421; this is a different one) naming Itqan (Fanar), the eight publishers, "CC BY-NC-ND 4.0" and its link; `qirat` and the wajh shown in the picker. One component per file with colocated tests: grouping by riwayah; two recitations of one reciter show different lines; unavailable surah states unchanged (ADR 0062). Visual check on the iPhone 17 simulator against the frame at 390 x 844. Gate: `npm run lint && npx tsc --noEmit && npm test && npx expo-doctor`; OTA only if no package or native change.

**10. Release wave 1:** add ids to `quran.itqan_released_recitations`, batch by batch, after the quality tables; then the OTA.

### Wave 2: Shu'bah, Warsh, Qalun

**11. Riwayah text for the aligner.** The pinned quran-text files (`warsh`, `qalun`, `shubah`) read by the tool from a pinned download with a blob-SHA check like the Madinah import's A1 (the mushaf import already pins it, `config/mushaf.php`); nothing is stored in the app or API. Per-riwayah ayah counts per surah are derived from them for the gate.

**12. Aligner on riwayah text (Python).** The text input is the riwayah file; completeness keys, anchors and the pause audit work on it. New `code_digest`, so ADR 0077 R5 needs a calibration record per non-Hafs riwayah, with the reference in N3. Tests: the existing Hafs outputs are byte-identical for the same input (regression golden files, as ADR 0077's list); a fixture in a marked placeholder text for Warsh-style numbering (ayah 0 basmala, merged ayahs) aligns to the right keys.

**13. Timing storage, API (the "Timing storage" table):** migration, model, importer, `riwayah_timings` pack table, tests listed above.

**14. Timing storage, device and the mushaf offer** (after D2): migration, reader, `active-ayah`, the offer sheet, the highlight on the Warsh, Qalun and Shu'bah mushaf pack. The mushaf pack downloads on acceptance (Wi-Fi rule of ADR 0090 item 13).

**15. Copy and align the 10** (quality mode, riwayah text), then **release wave 2** after the app update is live.

### Wave 3 and the held ones

**16. al-Duri (4)** after the numbering decision and the mushaf unhide; same steps 11 to 15.

**17. Docs:** the ADR Consequences edits, the Madinah plan item 9b, the `tools/mp3quran-ingest` README Itqan section, a runbook line for the bulk copy.

## Developer decisions, 19 Dec 2026

- Every Itqan recitation that can be timed gets word-by-word timings, the same way as the MP3Quran and Way2Quran reciters (aligner, `add-reciter` workflow; since 21 Dec 2026, 11, 190, 192, 193 and 197 use Itqan's own words, N16). All 39 Hafs recitations are being copied to R2 now.
- N1: the 18 recitations with no text source are held (not copied, not released) until a licensed text exists.
- N7: an unnumbered basmala (Warsh, Qalun) is its own `ayah 0` row.
- N8: Shu'bah uses the new riwayah timing table, with its own word positions.
- Step 0's Warsh feasibility check runs locally on the developer's Windows PC (torch on CPU, models in the Hugging Face cache).

### Step 0 result: Warsh is feasible (19 Dec 2026)

Recitation 17 (Warsh), surahs 112 and 1, aligned with the unchanged aligner (`run --surah N --tanzil <file>`) against a Tanzil-format text built from quran-text `data/mushaf/warsh.csv.gz` at `7bdefde` (blob `09a55971…`, 1,070,110 bytes, matches the pin; 6,215 lines = 6,214 ayahs plus `1:0`). Every word aligned. Surah 112: 15 words, ayah mean confidence 0.89 to 0.99, lowest word 0.66. Surah 1: 29 words with the basmala as ayah 0, ayah means 0.81 to 1.00, lowest word 0.46 (ayah 7). Confidence is not accuracy: the N3 sample check by ear is still needed. Windows note: set `PYTHONIOENCODING=utf-8`, or the CLI summary fails on cp1256.

## Open questions for the developer

The developer's answers 1–5 are recorded above; the old Q1–Q5 are closed. New and carried questions:

**N1. The 18 recitations with no text source** (15 riwayat: al-Susi, al-Bazzi, Qunbul, Khalaf, Khallad, Hisham, Ibn Dhakwan, Ibn Wardan, Ibn Jammaz, Ruways, Rawh, Ishaq, Idris, al-Duri 'an al-Kisa'i, Abu al-Harith). Proposed: hold them (not copied, not released) until a licensed text and ayah division exist; meanwhile ask the Complex. Or another route you prefer. Which riwayah's ayah division each follows must be confirmed from a scholarly source, not guessed (seven counting systems exist; R. Farrin, JIQSA, https://dspace.auk.edu.kw/items/c5eff105-85df-4be3-8fc9-952acd91fc63).
**N2. al-Duri 'an Abi 'Amr** (27, 28, 167, 198): decide al-Duri's numbering (6,217 text or 6,218 artwork, `step-14` options a, b, c) and unhide its mushaf, or hold the four.
**N3. Accuracy reference for non-Hafs.** The gate's trusted reference is Afasy, who is Hafs (ADR 0077 R5). No trusted Warsh, Qalun or Shu'bah timing exists. Proposal: per riwayah a sample sheet of ayah starts that you check by ear, plus the ADR 0077 independent ASR probes and the pause audit, with a zero-error bar on the sample. Or hold the riwayah until a reference exists.
**N4. Order.** Ship the 40 Hafs recitations first (proposed), then the 10, then al-Duri. Or release everything together?
**N5. If the user declines the mushaf offer,** what happens: plays with the Hafs text on screen and no highlight, with a note (proposed; this is a state, not a stage), or the offer is required?
**N6. Reading and Focus while a non-Hafs recitation plays.** They show Hafs text (ADR 0090 «Decided» 5; ADR 0100 is still a draft). Keep it, with the note, or make riwayah text in Reading and Focus (ADR 0100) a prerequisite?
**N7. Basmala convention** for riwayat whose basmala is unnumbered (Warsh, Qalun, Fatiha `1:0`): its own `ayah 0` row, or absorbed into ayah 1 as ADR 0060 decision 8 does for Hafs.
**N8. Shu'bah:** its numbering equals Hafs. Use the new riwayah table for uniformity (proposed) or the existing Hafs table, ayah-level only (its words differ slightly from Hafs, so word segments would be wrong there)?
**N9. Release without full timing (ADR 0060/0077 amendment b):** is "the developer reads the quality table and lists the id" the whole rule, or do you want a number (for example at most 5% of surahs without highlight)?
**N10. Itqan mushaf and font packages are not used** (see above). Confirm, and note that ADR 0100's EULA question may be revisited because the fonts carry a CC-BY-NC-ND label from the Complex via Itqan.
**N11. App before recitations.** Confirm: the app update (schema, picker, offer) ships before any non-Hafs recitation is released (an old app would play it without highlight). Use ADR `0060-force-update.md`'s mechanism if you want old apps blocked from it.
**N12. Quality copied:** the dry `default` (proposed). For 190 (effects only), 11 and 131: the slugs named in ADR 0124 decision 14, or leave 190 out? **Decided (developer, 20 Dec 2026):** 190 is included with `192kbps-with-effects`.
**N13. Overlaps** with QF (131, 132, 135, maybe 133, 134) and with MP3Quran and Way2Quran Hafs reciters: hide the Itqan copy (QF's wins) or show both? Different recordings.
**N14. API key:** create a free Itqan account for the key (higher limits, `c=` attributes usage to the app, stored only as a GitHub environment secret), or none.
**N15. Itqan's own timings:** checked by the gate (proposed) or imported as-is (MP3Quran's failed on 3 of 115 readings, ADR 0061 amendment).
**N16. Word-level** data for 11, 190, 192, 193, 197: ayah-level only in v1 (proposed)? **Answered, 21 Dec 2026** (replaces the 20 Dec finding, which was wrong): the API serves words with `include_words=true`. All five use Itqan's words. The gaps of 11 and 197 were filled the same day (6,180 and 6,172 of 6,236 ayahs have words), and 190's surahs 1 and 47 were added. Reasons and the per-ayah rule: ADR 0124 decision 13.
**N17. Naming** several recitations of one reciter: fold Itqan's wajh line into the display name (no schema change beyond `riwayah_key`), or add columns.
**N18. Credit and licence reading:** Sources only, or also the publisher on the reciter row? Does ND, in your reading, cover the timing files and the app's seek and segment playback? A written confirmation from Itqan is optional.
**N19. Budget and compute:** about $1.71 a month on R2 for the 72 (about $1.26 for the 54 without the text-blocked ones); the billing alert; whether the repo is private (Actions minutes for aligning 7 Hafs plus 10 non-Hafs, about 130 CPU-hours at the planner's estimate); repo size of committed timing JSON (ADR 0060: about 2.2 MB per reciter at word level).
**N20. Offline download size:** 1.1 to 3.5 GB per reciter, tracks up to 112 MB; any warning in the download manager (`docs/plans/downloads-storage.md` unread)?

## Release blockers

- ADR 0124 accepted; the amendments pasted into ADR 0060 and 0077; `CLAUDE.md` non-negotiable 2, the content plan and the spec edited by the developer.
- N1, N3 and N4 answered; N2 before wave 3.
- D1 and D2 approved (ADR 0087, captions «(بانتظار الموافقة)» removed on approval); no picker or offer code before.
- Every released recitation: all listed surahs copied and verified; manifest merged; gate or the amended rule passed; the quality table read by the developer.
- Wave 2: the app update live; the Warsh, Qalun and Shu'bah mushaf packs published; a calibration record per riwayah (ADR 0077 amendment c); the highlight verified on the mushaf pages.
- Credit strings approved in `ar` and `en`; R2 billing alert; no `cms.itqan.dev` reachable from the app (grep test).
- Quran text and checksum untouched (non-negotiable 1).

## First step

Step 0, the read-only spike, with its Warsh feasibility check (align one recitation-17 surah against quran-text `warsh`): it tells whether the aligner can do non-Hafs at all before anything else is built. In parallel the developer reads ADR 0124 and answers N1, N3 and N4, and D1 (the picker frame) can start, since it does not depend on them.
