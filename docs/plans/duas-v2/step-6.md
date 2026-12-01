# Duas v2, step 6: schema (MySQL, pack contract, mobile content.db)

Plan: `docs/plans/duas-v2.md`. ADR: `docs/adr/0105-duas-v2-reviewed-allow-list.md` («Developer decisions, 1 Dec 2026» are binding). For a Haiku implementer. Read `.claude/agent-rules.md`, `CLAUDE.md`, `apps/api/CLAUDE.md` and `apps/mobile/CLAUDE.md` first. Depends on nothing from step 5 or 7 (it can be built in parallel), but it must be finished before step 7.

**Hard rules.** No dua, hadith, Quran or grade text anywhere (code, tests, docs, comments, reports): placeholders only (`FIXTURE text 1 — not a dua`, or the Arabic placeholder `نص تجريبي ١ — ليس دعاءً`). Do not commit, push, switch branches or add a dependency. Migrations are additive and nullable; no destructive change. Do not touch Azkar tables, their pack or their keys. Do not hand-edit anything under `design/`.

## Goal

Add the storage that Duas v2 needs, additively, so that an old app with a new pack and a new app with an old pack both keep working:

1. a table for sourced Arabic dua texts (Masnun, Sunnah hisn, and HadeethEnc excerpts) with an optional English meaning and a display reference;
2. a table of key aliases (old favourite key to new key);
3. a word range on Quran spans;
4. group origin and parent on `dua_groups`;
5. the same shapes in the pack contract (`PackSchema`), the API models and factories, the mobile Drizzle schema, the mobile pack importer, and the spec.

No importer, no data, no UI in this step.

## Design (decided here; open questions are at the end)

### Item kinds in `dua_items.kind`

| kind | Meaning | Rows it owns |
| --- | --- | --- |
| `quran` (existing) | A Quran span rendered from our Quran text. Also used for `render_as_quran` items of Masnun and hisn. | one `dua_quran_spans` row |
| `hadith` (existing) | A whole HadeethEnc hadith (the one `whole_hadith` item). | one `dua_hadith` row |
| `sourced` (new) | A dua text taken from a source: a whole Masnun text, a whole or excerpted hisn text, or a HadeethEnc excerpt. | one `dua_sourced_texts` row; for a HadeethEnc excerpt also one `dua_hadith` row **with the same `item_id`** (the full hadith with HadeethEnc's explanation; the detail screen opens it with one tap) |

`dua_sourced_texts.origin` says where it came from: `masnun`, `sunnah_hisn` or `hadeethenc`. There is no separate kind for excerpts. Old apps list only `kind = 'quran'` and `kind = 'hadith'`, so they ignore `sourced` rows (they still show a Quran span that now has a word range as the whole verse, see open question 3).

### Tables

**`dua_sourced_texts`** (new). Migration `2026_12_01_100001_create_dua_sourced_texts_table.php`. Table charset `utf8mb4`, collation `utf8mb4_0900_ai_ci`, `innoDb()`, as the other `dua_*` migrations. Columns in this order:

| Column | Type | Null | Notes |
| --- | --- | --- | --- |
| `resource_id` | `foreignId` | no | FK `resources.id`, cascade on delete |
| `item_id` | `unsignedInteger` | no | |
| `origin` | `string(16)` | no | `masnun`, `sunnah_hisn`, `hadeethenc` |
| `arabic` | `mediumText`, `utf8mb4_0900_bin` | no | the dua text, byte for byte: the whole source field, or the excerpt runs joined by the item's joiner |
| `text_en` | `mediumText`, `utf8mb4_0900_bin` | yes | English meaning (Masnun and hisn whole items only; null for everything else) |
| `reference` | `mediumText`, `utf8mb4_0900_bin` | yes | the **display** reference (grade words already cut by the step 7 function) |
| `reference_raw` | `mediumText`, `utf8mb4_0900_bin` | yes | the reference as received; server only, never in the pack |
| `text_search` | `mediumText` (default collation) | no | the normalised Arabic (`SearchTextNormalizer`), the only normalised column |
| `source_id` | `foreignId` | no | FK `content_sources.id`, restrict on delete (as `dua_hadith`) |
| `source_key` | `string(96)` | no | the allow-list id (`b-<n>`, `h-<n>`, `he-<id>`) |
| `source_text_sha256` | `char(64)` | no | hash of the whole source field (the allow-list meaning, not the record hash of `dua_hadith`) |
| `excerpt_sha256` | `char(64)` | yes | the excerpt hash from the allow-list (NUL-joined runs); null for whole texts |
| `excerpt_segments` | `json` | yes | `[[from,to],...]` code-point offsets, for audit; server only |
| `source_version` | `string(64)` | no | `<commit>` for Masnun, `<dump_completed>` for hisn, `<snapshot date>` for HadeethEnc |
| `imported_at` | `dateTime(6)` | no | |

Keys: primary `['resource_id','item_id']`; unique `['source_id','source_key']` named `dua_sourced_texts_source_key_unique`; index `['resource_id','origin']` named `dua_sourced_texts_origin_index`. `down()` drops the table.

**`dua_key_aliases`** (new). Migration `2026_12_01_100002_create_dua_key_aliases_table.php`. Same table options. Columns: `resource_id` (`foreignId`, FK resources cascade), `old_key` (`string(191)`), `new_key` (`string(191)`). Primary `['resource_id','old_key']`; index `['resource_id','new_key']` named `dua_key_aliases_new_key_index`. `down()` drops the table.

**`dua_quran_spans`** (edit by migration). `2026_12_01_100003_add_word_range_to_dua_quran_spans_table.php`: add `word_from` and `word_to`, both `unsignedSmallInteger()->nullable()`, `word_from` after `verse_to`, `word_to` after `word_from`. Both null means the whole verses (every existing row). Same pattern as `2026_11_15_195745_add_word_range_to_azkar_segments_table.php`. `down()` drops both columns.

**`dua_groups`** (edit by migration). `2026_12_01_100004_add_origin_to_dua_groups_table.php`: add after `position`: `origin` `string(16)->nullable()`, `source_key` `string(96)->nullable()`, `parent_id` `unsignedInteger()->nullable()`. Meaning: `origin` null = HadeethEnc category (every existing row; no backfill), `masnun` = a Masnun category (parent null) or sub-category (parent set), `sunnah_hisn` = a hisn chapter. `source_key` holds the source's own key where `source_category_id` (an unsigned int, kept NOT NULL and unchanged in meaning) cannot: the Masnun category `url` slug, the Masnun sub-category id as text, the hisn `bab_id` (`1.00` form). Add index `['resource_id','origin','position']` named `dua_groups_origin_index`. `down()` drops the index then the columns.

### Pack contract (`PackSchema::tablesFor(ResourceGroup::Duas)`)

Existing tables keep their columns and order. New columns are appended **at the end** and are nullable. New tables are appended **after** the existing eight.

- `dua_quran_spans`: add `word_from` (integer, nullable), `word_to` (integer, nullable) at the end.
- `dua_groups`: add `origin` (text, nullable), `parent_id` (integer, nullable) at the end. (`source_key` stays server only, like `dua_items.source_key`.)
- New `dua_sourced_texts`: `resource_id` (int), `item_id` (int), `origin` (text), `arabic` (text), `text_en` (text, nullable), `reference` (text, nullable), `text_search` (text). Primary key and `orderBy`: `['resource_id','item_id']`.
- New `dua_key_aliases`: `resource_id`, `old_key` (text), `new_key` (text). Primary key and `orderBy`: `['resource_id','old_key']`.
- Final order of tables: `dua_items, dua_quran_spans, dua_hadith, dua_groups, dua_links, dua_collection_refs, dua_collection_books, dua_topic_links, dua_sourced_texts, dua_key_aliases`.
- `PackSchema::VERSION` stays `1`. Do not change `pack_schema_version`: the app's `assertPackMeta` refuses any other value.
- Pack contents rule, unchanged: `dua_collection_refs` and `dua_links` ship only rows with `review_status = 'reviewed'` (so a `candidate` ref never reaches a device). Do not change those filters.

### Mobile `content.db`

- Drizzle schema `apps/mobile/src/core/db/content/schema.ts`: add `duaSourcedTexts` and `duaKeyAliases` (same columns as the pack, `text_en`/`reference` nullable, composite primary keys, index `dua_sourced_texts_origin_idx` on `(resourceId, origin)` and `dua_key_aliases_new_key_idx` on `(resourceId, newKey)`); add `wordFrom`, `wordTo` (nullable integers) to `duaQuranSpans`; add `origin` (text, nullable), `parentId` (integer, nullable) to `duaGroups`.
- Migration file `0021_<name>.sql` produced by `npm run db:generate -- --name duas_v2` (see below). It must contain two `CREATE TABLE`, the index statements, and `ALTER TABLE ... ADD` for the four new columns, with no data change.
- Pack importer `apps/mobile/src/core/sync/content-tables.ts`: in the `duas` group add the two tables and the four columns in the same order as the pack (all four new columns `nullable`), add entities `dua_sourced_text` (table `dua_sourced_texts`, key `item_id`) and `dua_key_alias` (table `dua_key_aliases`, key `old_key`), with delete SQL like the others, and extend `deleteResourceSql` so both new tables are cleared first: put `DELETE FROM dua_key_aliases WHERE ${RESOURCE}` and `DELETE FROM dua_sourced_texts WHERE ${RESOURCE}` at the top of the list (before `dua_topic_links`).
- `apps/mobile/src/core/sync/content-sync.ts`: extend `OPTIONAL_PACK_TABLES` to `new Set(['dua_topic_links', 'dua_sourced_texts', 'dua_key_aliases'])`. A pack built before this change then installs with the new tables empty, and `packSelectList` reads the new nullable columns as NULL. (`dua_sourced_texts.origin`, `arabic` and `text_search` are NOT NULL in the app table; that is safe because the optional-table rule skips the whole table when the pack lacks it.)

## Files to create or edit

API (`apps/api/`):

- Create the four migrations above.
- Create `app/Domains/Duas/Models/DuaSourcedText.php` and `app/Domains/Duas/Models/DuaKeyAlias.php` in the style of `DuaHadith.php` (`final`, `HasFactory`, `$table`, `$incrementing = false`, `$timestamps = false`, `newFactory()`). `DuaSourcedText` casts `imported_at` to `datetime` and `excerpt_segments` to `array`.
- Create `database/factories/DuaSourcedTextFactory.php` and `database/factories/DuaKeyAliasFactory.php` (use `Database\Factories\Concerns\CreatesDuasResource` as `DuaItemFactory` does). `DuaSourcedTextFactory::definition()` creates a `DuaItemFactory` item in state `sourced()` and fills the placeholders: `origin` `masnun`, `arabic` `نص تجريبي ١ — ليس دعاءً`, `text_en` null, `reference` and `reference_raw` `FIXTURE reference — not a dua`, `text_search` `fixture text search`, `source_id` of a `content_sources` row with code `masnun-dua` (create it in the factory if absent, `permission_status` `granted`, other fields `FIXTURE`, as `CreatesDuasResource` does for `hadeethenc`), `source_key` `b-1` (use a unique number from a static counter), `source_text_sha256` `hash('sha256', <arabic>)`, `excerpt_sha256` null, `excerpt_segments` null, `source_version` `FIXTURE`, `imported_at` `now()`. Add states `hisn()` (origin `sunnah_hisn`, source code `sunnahcom`) and `english()` (`text_en` = `FIXTURE meaning 1`).
- Edit `database/factories/DuaItemFactory.php`: add `sourced(string $duaKey = 'masnun:1')` state (`kind` `sourced`, `source_id` null, `source_key` null).
- Edit `database/factories/DuaQuranSpanFactory.php`: nothing to change (new columns nullable) unless a test needs words; do not add states.
- Edit `app/Domains/Content/Packs/PackSchema.php` as in «Pack contract» (add `duaSourcedTexts()` and `duaKeyAliases()` static methods in the style of `duaTopicLinks()`; add columns inside `duaQuranSpans()` and `duaGroups()`).
- Edit `app/Domains/Content/Repositories/Eloquent/EloquentPackSnapshotRepository.php`: add the two models' `use` lines and two `match` arms `'dua_sourced_texts' => DuaSourcedText::query()->toBase()->where('dua_sourced_texts.resource_id', $resourceId)` and the same for `dua_key_aliases`.
- Edit `app/Domains/Content/Packs/DuasPackReadiness.php`: gate the new origins. When `DuaSourcedText` rows exist for the resource with `origin = 'masnun'`, the `content_sources` row `masnun-dua` must be `PermissionStatus::Granted`; for `sunnah_hisn` the row `sunnahcom`. Otherwise throw `PackBuildException` with a message naming the source code (no text). The HadeethEnc check stays as is (excerpts also have a `dua_hadith` row). This means a pack with sourced rows cannot be built until step 8 inserts the `masnun-dua` row as granted; tests insert the row themselves.
- Edit `database/factories/DuaGroupFactory.php`: nothing required.

Tests to update (existing, they would fail otherwise):

- `tests/Unit/Content/PackSchemaDuasTest.php`: ten tables in the order above; exact column lists including the new ones; extend the «omits server-only columns» test with `dua_sourced_texts.reference_raw`, `dua_sourced_texts.source_id`, `dua_sourced_texts.source_key`, `dua_sourced_texts.source_text_sha256`, `dua_sourced_texts.excerpt_sha256`, `dua_sourced_texts.excerpt_segments`, `dua_sourced_texts.source_version`, `dua_sourced_texts.imported_at`, `dua_groups.source_key`.
- `tests/Feature/Content/DuasMigrationTest.php`: extend `duasTableContract()` for the two new tables and the changed `dua_quran_spans` and `dua_groups` columns (column order and `?` for nullable as the file already does); add the new tables to the create/drop loops (`duasCreateMigrationNames()` derives names from the contract keys, so add contract entries; the add-column migrations need their own up/down assertions).
- `tests/Feature/Content/MirrorSchemaTest.php`: in `stores quran text in the binary collation and no other text column`, insert `'dua_sourced_texts.arabic'`, `'dua_sourced_texts.reference'`, `'dua_sourced_texts.reference_raw'`, `'dua_sourced_texts.text_en'` after `'dua_hadith.title'` (the list is sorted).

New API tests:

- `tests/Feature/Content/DuasV2SchemaTest.php`:
  1. up and down of each of the four migrations run cleanly and in reverse order (follow the pattern in `DuasMigrationTest.php`); the added columns are nullable; existing `dua_groups` and `dua_quran_spans` rows keep NULL in the new columns.
  2. `dua_sourced_texts` stores Arabic and English byte for byte: insert a placeholder containing U+200F, a combining mark and a double space, read it back with a raw `DB::table` select, `toBe` the same string (collation `utf8mb4_0900_bin`).
  3. unique `(source_id, source_key)` is enforced; deleting a resource cascades `dua_sourced_texts` and `dua_key_aliases`.
  4. the pack builder round trip: create a duas resource with one item of each kind (`quran` with a word range, `hadith`, `sourced` with a `dua_hadith` row under the same `item_id`, an alias, a group with `origin`/`parent_id`), grant the sources, build the pack (as `PackBuilderDuasTest.php` does; its helper `openDuasContentPack(string $gzipped): PDO` is defined at line 100 of that file and is not visible when your file runs alone, so copy it into your test under the name `duasV2OpenPack`), and assert: the pack has the ten tables; `dua_sourced_texts` has exactly the columns of the contract and no server-only column; the Arabic text is byte-equal; `word_from` and `word_to` are present; `dua_key_aliases` rows are present.
  5. **Old-reader compatibility on the pack:** for every legacy table, the first N columns of the packed table equal the legacy column list in the legacy order (hard-code the legacy lists in the test), and the legacy tables come first in `PackSchema::tablesFor`. This is what lets an app that selects only its known columns by name ignore the additions.
  6. `DuasPackReadiness`: a pack with `masnun` sourced rows throws `PackBuildException` while `masnun-dua` is `pending` and builds when `granted`; same for `sunnah_hisn` and `sunnahcom`; a pack without sourced rows is unaffected.
- A Quran-text guard: a test asserting that no `dua_*` table has a column that can hold Quran text: assert the list of text columns of `dua_quran_spans` is only `review_status` and `rule` (the existing guard idea; extend it, do not duplicate it if a guard test already exists: `grep -rn "dua_quran_spans" tests`).

Mobile (`apps/mobile/`):

- Edit `src/core/db/content/schema.ts`, `src/core/sync/content-tables.ts`, `src/core/sync/content-sync.ts` as above.
- Generate the migration: `cd apps/mobile && npm run db:generate -- --name duas_v2`. Check that it created `src/core/db/content/migrations/0021_duas_v2.sql`, `meta/0021_snapshot.json`, appended to `meta/_journal.json`, and added `m0021` to `migrations.js`. If `migrations.js` was not updated, add the import and the list entry by hand in the existing style. Never edit an older migration or snapshot.
- Edit `__tests__/content-sync.test.ts`: update `README_CONTRACT` for the `duas` group (tables and entities as above, columns in the pack order) so `lists exactly the shared pack contract` passes, and add:
  1. `installs a duas pack built before Duas v2, with the new tables empty and the new columns NULL`: model it on `installs a duas pack built before dua_topic_links existed` (line ~1218) and on the azkar word-range tests (line ~1305): build the pack without `dua_topic_links`, `dua_sourced_texts`, `dua_key_aliases` and without the four new columns; expect `pack-imported`, zero rows in the new tables, `word_from`/`word_to`/`origin`/`parent_id` NULL.
  2. `installs a Duas v2 pack and keeps its text exactly`: a pack with all tables and columns, one `sourced` item, its `dua_sourced_texts` row (placeholder Arabic with U+200F and a double space; `text_en` null in one row and `FIXTURE meaning 1` in another), one alias row, one span with a word range; assert the stored values are byte-equal and `text_en` NULL stays NULL.
  3. `ignores tables and columns it does not know`: a pack with an extra table `dua_future_table` and an extra column on `dua_items` installs fine and the known columns are intact (the importer selects by name).
- Create `src/core/db/content/duas-v2-migration.test.ts` modelled on `src/core/db/content/azkar-word-range-migration.test.ts`: rebuild the 0020 shape (drop the four new columns and the two new tables with `DROP`), run `0021_duas_v2.sql` statement by statement (split on `--> statement-breakpoint`), assert the columns exist, an existing `dua_groups` row and an existing `dua_quran_spans` row keep NULL, and the two new tables exist and are empty. Use `openAzkarContentDb()` from `jest/azkar-test-db`.
- Old-reader behaviour on the device: edit `src/features/duas/data/content-repository.test.ts` and `src/features/duas/data/categories.test.ts`: add one test each, seeding a `sourced` item (with a group of origin `masnun`, a `dua_sourced_texts` row and a `dua_hadith` row with the same `item_id`) beside the existing fixtures (`jest/duas-pack-fixtures.ts`: `seedDuasPackFixture`, `seedDuasFixtures`), and assert that the existing functions (`listQuranicDuas`, `listPropheticDuasInGroup`, the category list) return exactly what they returned without it (counts and keys unchanged, and the new group is not listed because it has no `kind = 'hadith'` item). Do not change those functions.

Spec: `docs/technical-spec.md`. The file has no per-table Duas section (only the paragraph at line 948, «Accepted follow-up: الأدعية»). Add, right after that paragraph, a short paragraph «Duas v2 schema (ADR 0105, step 6)» listing the new kind `sourced`, the two new tables with their columns, the four added columns, and the rule that the pack schema version stays 1. Do not paste any content text. Add one line each to §5 (MySQL), §6 (device) and §7 (pipeline) only if those sections already name the other `dua_*` tables: check with `grep -n "dua_" docs/technical-spec.md`; if they do not, do not invent sections.

## Gates

```bash
cd apps/api
vendor/bin/pest tests/Unit/Content/PackSchemaDuasTest.php tests/Feature/Content/DuasMigrationTest.php tests/Feature/Content/DuasV2SchemaTest.php tests/Feature/Content/PackBuilderDuasTest.php tests/Feature/Content/MirrorSchemaTest.php
composer qa                      # pint --test, phpstan (level 8), pest --parallel

cd ../mobile
npm run db:generate -- --name duas_v2     # once, before the tests
npm run lint && npx tsc --noEmit
npm test -- --maxWorkers=2 __tests__/content-sync.test.ts src/core/db/content/duas-v2-migration.test.ts src/features/duas/data
```

MySQL must be running (`brew services start mysql`). **Never run two Jest processes at the same time** and kill orphans first (`pgrep -fl jest`). Run the whole `npm test -- --maxWorkers=2` once at the end if time allows; do not run `expo-doctor` (no dependency changed). `node .github/scripts/npm-audit.mjs` is not needed (no dependency change).

## Do not

- Do not change `PackSchema::VERSION` or the `pack_schema_version` check, and do not reorder or rename an existing pack column.
- Do not drop, rename or retype an existing column; do not backfill `origin`.
- Do not store Quran text in any `dua_*` table; do not add a verse-text column anywhere.
- Do not add a NOT NULL column without a default to an existing table.
- Do not write an importer, a command, a seeder or any real data. Do not insert `content_sources` rows (step 8).
- Do not edit generated files under `design/`, the OpenAPI file or `packages/api-contract` (no endpoint changes in this step; if `composer qa` shows contract drift, stop and report).
- Do not touch the Azkar pack, its tables or `azkar_*` code.

## Out of scope

Reading the allow-list (steps 5 and 7), alias resolution and the new screens (step 10), source rows and credits (step 8), pack publishing (step 11).

## Open questions for the developer (do not decide; list them in your report)

1. **One kind `sourced` for everything text-like.** Alternative: separate kinds `masnun`, `hisn`, `excerpt`. The single kind keeps old apps blind to all new items and keeps the app queries simple; origin is a column. Confirm.
2. **Group hierarchy.** Masnun groups carry `parent_id` (category 38, sub-category 82 used). The Duas home may list the 38 categories (tapping opens sub-categories) or 82 flat sub-categories; the schema supports both. The UI choice belongs to step 9 (frames).
3. **Old-app window.** Until users update, an old app with the new pack shows a Quran span that has a word range as the whole verse (145 of 192 allow-listed spans have a word range), and shows the Quran spans of `render_as_quran` items too. New text kinds are invisible to it. If that is unacceptable, ship the app update (OTA, no native change) before the pack.
4. **Display reference stored, grade words in `reference_raw` only on the server.** The pack carries the display string only (grades are hidden app-wide, ADR 0042 D4). Confirm.
5. **English column is `utf8mb4_0900_bin`** like the Arabic ones, so `MirrorSchemaTest` lists it among the byte-for-byte columns. Confirm or say it should use the default collation.

## Addendum (orchestrator, 1 Dec 2026), binding (see step-7.md Addendum)

- `dua_sourced_texts` gains:
  - `text_ar_raw` (the source bytes, hash-checked; not in the pack);
  - `text_ar` (display, after the `hisn-markup-v1` closed list: `<br>`/`<p>` → "\n", instruction spans removed);
  - `instruction_ar` (nullable, the `hisn_arabic_instructions` content; shipped in the pack).
- Quran quotes inside a sourced dua are stored as ordered segments: a `dua_sourced_segments` table with `item_id, position, kind (text|quran), text_ar (null for quran), quran_surah, quran_verse_from, quran_verse_to, word_from, word_to`. It mirrors `azkar_segments`; check that table's real column names and copy them. An item with segments renders from its segments, and an item without them renders from `text_ar`. Add the table to `OPTIONAL_PACK_TABLES` and the drizzle schema. A pack round-trip test covers both item shapes.
