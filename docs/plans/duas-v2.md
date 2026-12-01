# Duas v2 — plan (proposed, 1 Dec 2026)

Status: **proposed; nothing is built.** ADR draft: `docs/adr/0105-duas-v2-reviewed-allow-list.md` (Proposed). Rule for every step: no dua, hadith or Quran text in code, tests, docs or reports; fixtures use placeholders; counts and ids only (`.claude/agent-rules.md`).

## Rests on

- Spec §5, §6, §7, §12, §14 (`docs/technical-spec.md`). Content plan «Duas» table and the Sunnah.com row (`docs/content-plan.md`).
- ADR 0044-duas (parts, sources, decisions 3, 5; amendments of 5 and 15 Nov 2026), 0091-duas-get-all-duas, 0092 (topics, audio), 0090-azkar-quls (excluded entries), 0055 (audio), 0038 (acceptance on public statements), 0031 (Azkar from OpenDua, Quran review pattern §11), 0042 (hadith, grades hidden, Arabic only), 0076, 0014 (no Quran translations), 0087 (design flow), 0075.
- Existing: `apps/api/config/duas.php`, `duas_quran_map.php`, `duas_topics.php`; migrations `2026_11_03_1000xx_create_dua_*`, `2026_11_15_100000_create_dua_topic_links_table.php`; `dua_favorites(dua_key)` in `apps/mobile/src/core/db/user/migrations/0005_my_duas.sql`; `sunnahcom` source row `2026_11_01_110002_insert_sunnahcom_content_source.php`. Local DB: 80 items, 80 spans, 0 hadith rows (production holds the HadeethEnc rows; confirm counts on the server in step 0).
- Developer gate (1 Dec 2026): the developer reviews every candidate before import and wants only actual duas, not narrations.

## Hard gate

Step 1 is the developer's review. The importer reads only `apps/api/database/data/duas-v2/allow-list.json`, committed, SHA-256 pinned in `config/duas.php`. Not on the list, not shipped. Every later step that touches content depends on step 1. Steps 2 to 4 (snapshots, candidate generator, schema) can be built before the review because they ship nothing.

## Decisions that need the developer (defaults are recommendations, not decisions)

**Developer, 1 Dec 2026:**
- Review done. The result is `apps/api/database/data/duas-v2/allow-list.json`: 764 ship (325 B, 247 hisn, 192 Quran); 19 hisn dropped; 3 duplicate Quran spans; 6 hisn excerpts with edge punctuation trimmed by a closed list (option A).
- Defaults accepted for decisions 2, 3, 7, 9 and 10. Decision 5 changed: English dua meaning allowed, never hadith (ADR 0105, «English»).
- Decisions 1, 6, 8, 11 and 12 were settled in review.
- Current HadeethEnc prophetic duas (100 after config exclusions): the developer reviews each, keep whole or drop. HadeethEnc's terms forbid cutting.
- Step 4 (candidate generator) is dropped. The review already produced the allow-list.

1. **Scope (developer decided, 1 Dec 2026).** Azkar is not touched: its OpenDua source, tables, pack, reader, audio and `entry_key`s stay exactly as they are (ADR 0031, 0040, 0047). B and C change only the Duas section. Sunnah.com hisn enters Duas as Duas content, not as an Azkar replacement. Overlap with Azkar segments (about 151 exact, 31 near) is shown on the review page as information only; nothing is dropped or merged automatically, and the developer decides. Review candidates after dedupe: 150 Quran spans or unresolved, 325 B prophetic duas, 266 Sunnah hisn, 741 in all. Still open for the developer: whether the reviewed list replaces the current Quranic (80) and HadeethEnc items (default: yes, the current items are on the same review list and the developer's marks decide, so «instead of the current duas» is applied by the developer's own marks) and whether B's prophetic duas form a second group beside Part 3 (default: yes, grouped by B category names).
2. **B titles and introductions.** Default: show neither as written. Group by B category and sub-category names (source labels). Some titles are promotional («دعاء الصباح للحماية والبركات»), and `introduction` is editorial; rewriting is barred (non-negotiable 6). Use the introduction only for the repeat count if the developer reads and confirms it per item (allow-list field `repeat_count`, a number, not text).
3. **Grades inside B references.** Default: keep the reference verbatim in the database; display a version with the grade word cut by a closed list of grade terms, and show both strings on the review page so the developer approves the cut per item (allow-list `reference_mode`: `verbatim` or `without_grade`). Alternative: drop the 252 rows.
4. **Footnote-only references (21) and internal duplicates (71).** Default: footnote-only rows are not shown as candidates unless the developer picks them (no usable reference); duplicates are collapsed on the review page to one candidate with the others as «same text» ids, the developer keeps one.
5. **English.** Default: off for Quran duas, off for B, off for C until Sunnah.com confirms English use in writing.
6. **Hadith reference link (developer rule, 1 Dec 2026).** A dua item shows only the dua text, never the narration around it. It may carry a hadith reference as (collection slug, number, status), stored in the existing `dua_collection_refs` (`candidate` or `reviewed`); tapping a `reviewed` ref opens the full hadith in the Phase 7 reader. Default: refs stay `candidate` (not shown as links; the reference text shows as plain text) until the Sunnah.com switch and the Muslim renumbering are decided (separate, unanswered), then the developer reviews them. A ref is never derived by number matching alone.
7. **C monthly refresh.** Default: manual. A command `duas:sunnah-refresh` diffs a newly extracted file against the pin and prints a report (counts, changed ids); changed approved ids go stale and wait for re-approval; a calendar reminder monthly. Alternative: scheduled API job (5 req/s and 5,000/day fit; flaky, two 500s in about 270 calls; key lives only in `apps/api` env).
8. **8 unresolved and 4 multi-span Quran duas.** Default: put them on the review page with candidate spans from the generator and let the developer set or drop each.
9. **Audio.** Default: none from B or C; ADR 0055 stands (Quran dua plays from the reader; Hisn plays through Azkar; others silent).
10. **Saved items of removed duas.** Default: aliases for kept spans, silent skip for dropped (existing behaviour); optional one-time notice is a developer call.
11. **Non-dua Quran passages and narrations.** Default: all are candidates with a flag, never pre-marked; the developer drops them.

12. **Narration mixed with the dua (developer rule, 1 Dec 2026).** Step 4 flags every candidate whose source text carries narration (chain, «قال», story) next to the dua. The developer marks each `keep`, `drop` or `needs-trim`. Default for `needs-trim`: it does not ship. Only if the developer asks, the allow-list may hold a mechanical excerpt (start and end character offsets into the pinned source text plus the source hash): a byte-exact substring, never retyped or rewritten, and the offsets are what the developer approved. No excerpt is made by an agent without that mark. (HadeethEnc's own rule against modification keeps its items whole: keep or drop only.)

## Steps

### Step 0 — Developer: accept or change decisions 1 to 11; confirm production counts of `dua_items` by kind (read-only)
Test: none. Output: ADR 0105 status updated.

### Step 1 — Developer review (hard gate, no code by agents)
Input: candidate file from step 4 and the orchestrator's review page. Each candidate shows a narration flag and gets keep, drop or needs-trim (decision 12). Candidates (741 after dedupe): 150 Quran spans or unresolved (including passages that are not supplications), 325 B prophetic duas, 266 Sunnah hisn (Azkar overlap shown as information), plus the current Quran and HadeethEnc items for the replace question. Output: keep/drop per candidate exported to `allow-list.json` with ids, field, span, reference mode, source-text SHA-256; committed; its SHA-256 pinned in `config/duas.php`.
Done when: the file validates (step 5) and the developer commits it.

### Step 2 — masnun-dua snapshot (API, Haiku)
`duas:snapshot masnun`: fetch the pinned commit's `translation/ar/*.json`, `categories/ar.json`, `sub-categories/ar.json`, store bytes as received under `apps/api/storage/app/duas/masnun/<commit>/`, manifest with per-file SHA-256 and a manifest SHA-256 pinned in config. A hash mismatch is an error. No API key.
Tests (Pest): manifest written; tampered file fails; fixture files only (placeholder text); no network in CI (HTTP fake).

### Step 3 — Sunnah.com hisn extract (API, Haiku)
`duas:sunnah-extract <dump-or-dir>`: reads the local SQL dump table, writes the hisn rows (id, book, babID, Arabic text field) to a committed JSON with SHA-256 in config. Never calls the Sunnah.com API; the key is not used. Keeps raw text; narrator tags, if any, are left as received and flagged in the candidate list (hadith-switch strip decision is separate).
Tests: reads a fixture dump, deterministic output, hash pin check.

### Step 4 — Candidate generator (API, Haiku)
`duas:v2-candidates` writes `storage/app/duas/candidates.json`: ids, source, flags only (Quran bucket, no-reference, has-grade, footnote-only, duplicate-group id, exact/near match to Azkar segments or current duas, span proposals for Quran with `exact|multi|none`, a `narration_mixed` flag from a closed marker list, and a proposed hadith ref (collection, number) parsed from the reference string with status `candidate`), plus the text the review page needs read from the pinned snapshot at render time. The file is git-ignored. Counts must equal 150, 325 and 266 (741) after dedupe (raw: 396 survivors, 138 spans, 268 hisn rows) or the command prints the difference.
Tests: counts on fixtures; narration flag on placeholder fixtures; word-set overlap rule; Quran span matcher against the Tanzil file in `packages/quran-text-check/data`; the matcher never writes Quran text.

### Step 5 — Allow-list schema and validator (API, Haiku)
`duas:v2-validate`: allow-list JSON schema, each id exists in its pinned snapshot, each source-text SHA-256 matches (else `stale`), spans inside surah bounds, no text fields present, file SHA-256 equals the config pin. Production import fails on a pin mismatch; `stale` entries warn.
Tests: each failure mode; placeholder fixtures.

### Step 6 — Schema (API + mobile content.db, Haiku)
Additive migrations: new `dua_items.kind` values for B and C, a `dua_sourced_texts` table (resource_id, item_id, arabic, reference, reference_mode, source_id, source_ref), `dua_key_aliases` (old_key, new_key); the existing `dua_collection_refs` carries (collection slug, number, status) for the hadith link. Drizzle migration for `content.db`, schema version unchanged (nullable and additive). Update spec §5, §6, §7.
Tests: migration up/down; pack builder round trip; old app with new pack ignores new tables.

### Step 7 — Importer (API, Haiku)
`duas:import` reads the allow-list only. Order: validate, load Quran spans (only listed), load B items by listed id, load C items by listed id, build groups from B category names (decision 2), write aliases, `--defer-pack` as today. Anything not listed is absent from the new pack. Existing HadeethEnc rows follow the same list (decision 1).
Tests: listed id ships and unlisted id does not; re-run is idempotent; production rejects pin mismatch; Quran text never stored in any dua table (existing guard test extended).

### Step 8 — content_sources and credits (API, Haiku)
Reviewed migration: `masnun-dua` inserted `granted` (note: README statement, developer decision, date); `sunnahcom` updated (terms of 1 Dec 2026, `granted`). Credits screen strings for both (name only, no permission wording, memory «no permission wording in app»).
Tests: migration; credit renders in ar and en.

### Step 9 — Frames (developer flow, ADR 0087)
Draw in `screens/frames/duas/`: one reference-only detail frame for B and C items (only the dua text, source line, optional tappable hadith reference, no narration, no grade, no explanation) with `Dark` and `English` variants; a category frame variant for B sub-category groups only if `DuasCategory` cannot carry it. New `gx-fig` captions carry «(بانتظار الموافقة)» in `screens/index.html` (the frames-pre-approved memory applies only if the developer says so). Rebuild `python3 design/screens/scripts/build.py && python3 design/scripts/build_reference.py`; review at `design/<stack>/<Screen>/index.html?theme=both&dir=both&sizes=compact,medium,expanded,landscape`. Never hand-edit `design/`.

### Step 10 — App: repositories and screens (mobile, Haiku; Opus if the reader is touched)
Read the new kinds in `features/duas/data`, a reference-detail component (own file, own test), groups from B names, alias resolution in `listDuaFavoriteCards`, search over the new text (`text_search` derived, only that column is normalised). Reuse the existing components; strings in `locales/{ar,en}.json`.
Tests per component: render, props, interaction, RTL, role and label; favourites alias test; repository tests against fixtures; accessibility; `useWindowClass()` only.

### Step 11 — Pack bump and release
**Release checklist (1 Dec 2026):**
1. Pin `duas.allow_list.sha256` (`php artisan duas:v2-validate` prints it) and set `duas.allow_list.enabled` true.
2. Developer commits.
3. OTA app first.
4. Then deploy the API, which runs the migrations including `2026_12_01_100008`.
5. Server run: `duas:snapshot-masnun`, `duas:import`, `hadith:import --collection=tirmidhi`, `content:ensure-packs`.
6. Duas and Tirmidhi packs bump once each.

**Release order (step 6 finding, 1 Dec 2026):**
- The current app's `listPropheticDuaSections` lists every `dua_groups` row, so an old app with the new pack shows empty v2 sections.
- Ship the app first, by OTA (`eas update`), with the `origin IS NULL` filter (step 10). Only then deploy the API that builds the new pack.
- An install that has not taken the OTA yet still shows empty sections until its next launch. The developer accepts this, or the API holds the new pack until most installs have updated.

Version bump through the normal pack build; run `npx eas-cli fingerprint:compare`; if equal, `eas update --channel production`, otherwise a store build (developer's call). Deploy API first (pack builds at web start, ADR 0044-packs-build-at-web-start).

## Tests per spec §14 (summary)

API Pest: snapshot, extract, candidate counts, validator, schema, importer gate, source rows, pack round trip, contract regeneration if an endpoint changes (`npm run generate -w @quran/api-contract`). Mobile: Jest per component, repository, favourites alias, offline-first (airplane-mode check on the iPhone 17 Pro simulator). Checks before done: `composer qa`; `npm run lint && npx tsc --noEmit && npm test && npx expo-doctor`; visual check against the frame at 390 × 844 (`frame-shot.py`). Never two Jest runs at once.

## Release blockers

1. Allow-list committed and pinned; validator green. 2. Decisions 1 to 11 settled. 3. Frames approved. 4. Source rows `granted` by reviewed migration. 5. Hadith refs shown only when `reviewed`; no item shows narration the developer marked needs-trim without an approved excerpt. 5b. Favourite aliases tested with real saved keys. 6. No B field outside the allowed list is stored (test). 7. Sunnah.com key absent from the repo and the app (grep check in CI). 8. Audio unchanged (ADR 0055 architecture test still passes).

## Risks

- B's README is the only permission; no LICENSE file. Ask the owner for a written line (non-blocking, as ADR 0038).
- Sunnah.com terms discourage production API use; this plan uses the dump, not the API.
- Upstream correction after approval makes entries stale; re-review cost is on the developer.
- Duplicate ADR numbers and Phase 7 renumbering: do not link B hadith references by number (decision 6).
