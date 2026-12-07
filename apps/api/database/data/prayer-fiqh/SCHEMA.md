# Prayer fiqh catalogue JSON (ADR 0111)

Path: `apps/api/database/data/prayer-fiqh/catalogue.json`.

Local reviewed notes only. No external download. Import: `php artisan prayer-fiqh:import`.

## Top-level object

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `schema_version` | integer | yes | Must be `1`. |
| `catalogue_slug` | string | yes | ASCII, max 64. Must match `config('prayer-fiqh.catalogue_slug')`. |
| `source_version` | string | yes | Bump when Arabic or English body bytes change. |
| `topics` | array | yes | Ordered topics (see below). |

## Each topic

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `slug` | string | yes | Stable ASCII id. Unique. |
| `position` | integer | yes | Display order, unique, ≥ 1. |
| `title_ar` / `title_en` | string | yes | Topic title. |
| `summary_ar` / `summary_en` | string \| null | no | Short blurb under the title. |
| `items` | array | yes | Articles under the topic. |

## Each item

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `slug` | string | yes | Unique within the catalogue. |
| `position` | integer | yes | Order within the topic (siblings share a parent). |
| `kind` | string | yes | `rule` \| `example` \| `case` \| `note`. |
| `parent_slug` | string \| null | no | Parent item slug in the same topic for nesting. |
| `title_ar` / `title_en` | string \| null | no | Optional heading. |
| `body_ar` / `body_en` | string | yes | Body text. Arabic is the PDF «فقه الصلاة» (lecture notes) word for word, in its own order; the only changes are the typo fixes listed in `docs/runbooks/prayer-fiqh-import.md`. Never paraphrase or add. English is a translation draft for the developer to review. |
| `references` | array | yes | May be empty. |

## Each reference

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `label_ar` / `label_en` | string | yes | Short citation label. |
| `quote_ar` / `quote_en` | string \| null | no | Quoted text shown under the body. Plain text only; no deep links. `quote_ar` is a Quran verse copied byte for byte from `database/data/quran/tanzil-quran-simple-1.1.txt` (a test checks it). |

## Validation (import)

- `schema_version` = 1; `catalogue_slug` matches config.
- Topic and item slugs unique; positions unique per sibling group.
- `kind` in the allowed set; `parent_slug` must exist in the same topic when set.
- Fingerprint = SHA-256 of file bytes + normalised plan; unchanged import returns `unchanged`.
