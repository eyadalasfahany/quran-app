# 0111 — Prayer fiqh pack for How to pray (أحكام الصلاة)

Date: 2026-12-07 · Status: **accepted** (developer, 7 Dec 2026). Amends ADR 0101 (How to pray). Rests on ADR 0010, 0043 (local reviewed JSON → pack), 0075, 0087.

## Context

The How to pray screen (ADR 0101) teaches wudu and salah step by step from Hisn words and sketches. The developer asked to add أحكام الصلاة notes (lecture summary) as readable topics inside that feature: pillars, obligations, sunan, disliked acts, waswas, recitation guidance, sutrah, permitted acts, and sujood as-sahw.

Requirements from the developer (7 Dec 2026):

1. Content lives in a committed local JSON catalogue — not synced from OpenDua or any external API.
2. Import once into MySQL, ship as a content pack to mobile `content.db`.
3. Show inline references (ayah / short citation text) on the card; do **not** deep-link into the reader, hadith, or other features.
4. Do **not** show a source attribution chip for this pack only; skip the `content_sources` permission gate used by Names.
5. Ship Arabic and English in the JSON (English reviewed before production import).
6. Temporarily ship **both** UI placements (third segment على كيفية الصلاة, and a linked `/prayer-guide/fiqh` screen) so the developer can pick one and delete the other.

## Decision

1. **Pack group** `prayer_fiqh` (`ResourceGroup::PrayerFiqh`). Tables: `prayer_fiqh_topics`, `prayer_fiqh_items`, `prayer_fiqh_references`.
2. **Catalogue** at `apps/api/database/data/prayer-fiqh/catalogue.json` with `SCHEMA.md`. Import: `php artisan prayer-fiqh:import {path?} {--dry-run} {--build-packs|--defer-pack}`.
3. **No source gate.** A `content_sources` row `prayer-fiqh` exists for the `resources.source_id` FK and is inserted as `granted`. Importer never checks permission status. No on-screen source label.
4. **References** are plain text rows (`label_*`, `quote_*`) under an item. Taps go nowhere.
5. **Auto-install** with content sync (same list as Azkar/Duas): the guide needs the pack offline.
6. **UI A/B (temporary):** segment «أحكام» on `/prayer-guide`, and route `/prayer-guide/fiqh` with an entry control on the guide. Shared list/detail components. After the developer chooses, delete the unused placement in a follow-up.
7. **ADR 0101 form rules stay** for the wudu/salah steps. This pack is separate reading material; no madhhab label on the guide.

## Consequences

- Spec §5 / §7 / content plan gain a `prayer_fiqh` row.
- Production imports on web start (`docker/start-web.sh`: `prayer-fiqh:import --defer-pack`, then `content:ensure-packs`); unchanged bytes are a no-op.
- Design frames `PrayerGuideFiqh*` wait for approval (ADR 0087).
- Cleanup todo: remove one of the two UI placements after the developer confirms.

## Amendment (7 Dec 2026, review)

The first catalogue paraphrased the notes, added rulings the PDF does not have and contradicted it in places (combining sūrahs, doubt, the place of sujood as-sahw, the verse 107:5 used as evidence). It was replaced by a word-for-word transcription of the PDF «فقه الصلاة» (13 pages), in its own order. The only changes are the typo fixes listed in `docs/runbooks/prayer-fiqh-import.md`; one of them (p.13 «على المأموم» → «على الإمام») waits for the developer. The verse is a reference quote with Tanzil bytes, checked by a test. English is a translation draft that the developer reviews before release. Open for the developer: the licence of the notes (a third-party summary of Dr. Saad al-Khathlan's lectures, recorded here as `granted` with no permission on file and no on-screen credit).

## Amendment (7 Dec 2026, UI)

The developer asked that the «أحكام» segment look and work like the wudu and salah segments. It now uses their parts: the numbered strip (one chip per topic), «الموضوع ٣» and the topic title in the step header, the topic's items as cards, «٣ من ٩» under the title, and the bottom row (previous, «الموضوع التالي», «تم» on the last topic). Topics never chain into or out of the wudu and salah steps. The `PrayerGuideFiqhList` and `PrayerGuideFiqhArticle` frames still show the earlier list-then-article layout and need redrawing to match before approval (ADR 0087). The linked `/prayer-guide/fiqh` screen (placement B) is unchanged.

## Amendment (7 Dec 2026, topic content)

The developer approved the `PrayerGuideFiqhTopic` and `PrayerGuideFiqhTopicCases` frames for the content inside the «أحكام» tab; the tab bar and strip are unchanged. A ruling is a card with a brand bar on its start edge, a titled note a plain card, and an untitled note with nothing under it plain text with no card. Cases and examples sit inside their parent under a hairline, indented by a thin start-edge line. In a body, a run of «١.» lines shows as numbered rows with a badge, and a line starting «مثال:» («Example:») as a gold example block (`parseFiqhBody`); this is layout only, and the text shows as stored. A body that only repeats its title is not shown twice.

## Amendment (7 Dec 2026, entry and source)

The developer removed the «أحكام الصلاة» entry card from the wudu and salah parts, and the linked `/prayer-guide/fiqh` screen it opened (placement B); the «أحكام» segment is now the only way in. The other fiqh components stay. Each topic ends with one source line naming only Dr Saad al-Khathlan's lectures, as the PDF does: «المصدر: محاضرات فقه الصلاة / د سعد الخثلان» ("Source: Fiqh of Prayer lectures, Dr Saad al-Khathlan"). The summarizer is not named in the app (developer).
