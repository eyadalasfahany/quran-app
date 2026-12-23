# Step 13b: the manifest names each recitation's riwayah (additive `riwayah_key`)

Plan: `docs/plans/itqan-recitations.md` (wave 2; added 19 Dec 2026 on the developer's approval: "add riwayahKey"). ADR 0124 decisions 8, 12, 16. Brief written 19 Dec 2026. Read `.claude/agent-rules.md`, `apps/api/CLAUDE.md`, `apps/api/.ai/rules/{index,domains}.md` first. Do not commit, push, add dependencies, or edit `CLAUDE.md`, ADRs or the spec. No network, no live Itqan, no R2. Never print religious text.

**Why.** Step 9 groups the Listen list by riwayah and step 14 offers a riwayah's mushaf. Both need the riwayah of reciters whose pack is **not installed**. Today the manifest (`GET /api/v1/content/manifest`) has no riwayah, and `recitations.riwayah_key` reaches a device only inside a non-Hafs pack (step 13). **Steps 9 and 14 depend on this step.**

**Depends on** step 2 (`recitations.riwayah_key`, nullable, migration `2026_12_18_100001`, in the working tree; read 19 Dec 2026). API and contract only: no mobile code, no migration, no pack change (`PackSchema::VERSION` stays 1), no design change.

## Goal

Each manifest entry gets a field `riwayah_key`: for a `chapter_recitations` resource it is the recitation's `riwayah_key`, and `'hafs'` when that column is null (every existing QF, MP3Quran and Way2Quran recitation is Hafs); for every other group it is `null`. Additive: an app that ignores the field is unaffected.

## Files to change (names exact; all exist, read 19 Dec 2026)

1. `apps/api/app/Domains/Content/Data/ContentManifestEntryData.php`: add `public readonly ?string $riwayahKey,` **right after `$style`** (constructor order: `…, $nameAr, $style, $riwayahKey, $authorName, …`). The only constructor call is in `ContentDeliveryService::manifest()` (grep `ContentManifestEntryData(` to confirm before editing; update any other).
2. `apps/api/app/Domains/Content/Services/ContentDeliveryService.php`: in `manifest()` pass `riwayahKey: $this->servedRiwayahKey($resource),` after `style:`. New private method next to `servedStyle()`:
   ```php
   private function servedRiwayahKey(Resource $resource): ?string
   {
       if ($resource->group !== ResourceGroup::ChapterRecitations) {
           return null;
       }

       $key = $resource->recitation?->riwayah_key;

       return is_string($key) && $key !== '' ? $key : 'hafs';
   }
   ```
   `activeWithPacks()` already eager-loads `recitation`; no query is added. (Check `App\Domains\Content\Models\Recitation` exposes `riwayah_key` as an attribute and in its `@property` docblock; step 2 added it.)
3. `apps/api/app/Domains/Content/Http/Resources/ContentManifestEntryResource.php`: add `'riwayah_key' => $this->resource->riwayahKey,` after `'style'`, and `riwayah_key: string|null,` after `style: string|null,` in the `@return` array shape.
4. `apps/api/app/Domains/Content/Http/Resources/ContentManifestResource.php`: add `riwayah_key: string|null,` after `style: string|null,` in the `@return` docblock only.
5. Contract: from the repo root run `npm run generate -w @quran/api-contract` (Scramble export with `--fail-on-unknown`, then `openapi-typescript`). Commit-ready outputs: `packages/api-contract/openapi.json` and `packages/api-contract/src/schema.d.ts`. The diff must show `riwayah_key` (nullable string) in the manifest resource properties and its `required` list, and nothing else. If anything else moves, stop and report.

## Behaviour rules

- A recitation with `riwayah_key` null, empty or missing reads `'hafs'`. Every other group reads `null`, never `'hafs'`.
- Values are the keys of `svg_mushafs.key`: `hafs`, `shubah`, `warsh`, `qalun` (and `duri`, held). The API does not validate the value here (step 2's importer and `quran.itqan_riwayat` own it).
- The manifest ETag is the hash of the response body (`ContentManifestResource::withResponse`), so adding the field changes every device's cached ETag once. That is intended: devices re-read the catalogue, as with `style` (ADR 0062 era). No other cache is involved.
- No new query; the manifest stays one pass over `activeWithPacks()`.

## Tests (Pest, `RefreshDatabase`, MySQL; extend `tests/Feature/Content/ContentDeliveryTest.php`, which already has the helper `packedRecitation(string $sourceKey, ?string $reciterNameAr, ?string $nameAr = null, ?string $style = 'Murattal')` at ~line 394 and the `style` cases at ~655 and ~676; read them and build the new cases the same way)

1. A recitation with `riwayah_key = 'warsh'` shows `riwayah_key: 'warsh'` in `/api/v1/content/manifest`; one with `'qalun'` and one with `'shubah'` likewise (one dataset).
2. A recitation whose `riwayah_key` is null shows `'hafs'`; one with `'hafs'` shows `'hafs'`.
3. A resource of another group (a tafsir and one other, as the style test does) shows `riwayah_key: null`.
4. The key is present on every entry (`array_key_exists`), so a client can rely on it.
5. The manifest ETag changes when a recitation's `riwayah_key` changes (the existing ETag test pattern, if there is one; otherwise assert two responses differ).
6. The existing tests in this file, `ContentHandlersTest`, `PackBuilderTest` and `RiwayahPackTest` pass **unchanged**.
7. Contract drift: the repo's contract check (CI "fails on drift") passes after regeneration; run it the way `.github/workflows` does if it is a script, else state that the regeneration produced the diff described above.

## Gates (from `apps/api`; Windows notes in `docs/plans/phase-6/README.md`; paste the real output)

```
php -d memory_limit=2G vendor/bin/pest tests/Feature/Content/ContentDeliveryTest.php tests/Feature/Content/ContentHandlersTest.php tests/Feature/Content/RiwayahPackTest.php
vendor/bin/pint --dirty --format agent
vendor/bin/pint --test
vendor/bin/phpstan analyse
```
Then `composer qa` is the gate in `CLAUDE.md`. On this Windows machine **do not use `--parallel`** and run Pest as `php -d memory_limit=2G vendor/bin/pest` (full suite), so run the full suite that way instead of the `pest --parallel` inside `composer qa`; the known baseline failures on this machine (`PingQuranFoundationCommandTest`, `HealthRepositoriesReachableTest`, `PackBuilderTest`; see the README) are not to be fixed, only listed. LF line endings in every file (CRLF trips Pint). Put the Laragon PHP 8.5 folder first on `PATH` for the contract command (`/c/laragon/bin/php/php-8.5.12-Win32-vs17-x64`, Node 26 prefix from the README). Report which of these you ran.

## Out of scope

Mobile (`catalog_resources.riwayah_key`, migration, grouping: step 9), the pack tables (step 13), a pack version bump, validating riwayah values, spec §9 and ADR edits (the developer's, on acceptance), any design change.
