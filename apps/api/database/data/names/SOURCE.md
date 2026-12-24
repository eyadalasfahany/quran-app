# Names list — source record (step N1, human)

Do not import production data until every field below is filled and reviewed. Filled 15 Dec 2026: the developer chose the Tirmidhi text the app already ships, cut by code.

| Field | Value |
| --- | --- |
| List enumeration | Tirmidhī narration (ADR 0043 decision 1) |
| Edition title | Sunan al-Tirmidhi (Arabic), `ara-tirmidhi.json` of fawazahmed0/hadith-api, the edition the app's hadith section ships |
| Publisher | fawazahmed0/hadith-api, commit `df57907be35291c91ad6a6691180e22ca9920784` (file sha256 `408028cd56329ed78edbe3ad443beb96b58e16c3e5bd49f9bc7b0eac77c8820f`) |
| Year | pinned 1 Nov 2026 (ADR 0076) |
| Hadith / narration number | 3507 (book 48, hadith 138); «اللَّهُ» is name 1, then the 98 names from «الرَّحْمَنُ» to «الصَّبُورُ» |
| Transcriber | none: cut by code (`extract_tirmidhi.py`), each name an exact slice of the hadith text (developer decision, 15 Dec 2026) |
| Reviewer | developer (sign-off on all 99 pending) |
| Review date (ISO) |  |
| Source label wording (Arabic, reviewer-approved) | القائمة: سنن الترمذي، الحديث ٣٥٠٧ (draft, pending approval) |
| Rights status | granted by `2026_12_15_100001_grant_names_tirmidhi_content_source.php` (Unlicense source, ADR 0043 amendment 15 Dec 2026) |
| Optional HadeethEnc note ids (10416, 64673) | deferred unless developer re-accepts ADR 0042-features-enabled-by-default §2 risk |
| Data file | `tirmidhi.json`, written by `extract_tirmidhi.py`; 99 names; meanings later (developer, 15 Dec 2026) |
| Data file SHA-256 (after N2) | `1dda5c6d35ee7fb55e2a35054a7c66afc0bb09f57bfde18ed12123e736ef33a2` |
| AlAdhan diff-only check date | |

## Explanations (ADR 0147)

| Field | Value |
| --- | --- |
| Book | «شأن الدعاء», Abu Sulayman al-Khattabi (d. 388 AH), ed. Ahmad Yusuf al-Daqqaq, Dar al-Thaqafa al-Arabiyya |
| Text | OpenITI `0388AbuSulaymanKhattabi.ShanDuca.Shamela0095700-ara1`, commit `02600631553b1f5b9ba6c7d61cc679cbf45062b5`, sha256 `96a8432d17a214a7d553de81f98ebee80dd636c97a0480dbcad675619d59e355` |
| Rights | CC BY-NC-SA 4.0 (OpenITI, ADR 0076) |
| Cut by | `extract_khattabi.py` into `khattabi.json` (99 texts, not imported) |
| Approved texts | `khattabi-reviewed.json` (name to SHA-256 of the approved text); all 99 approved by the developer, 24 Dec 2026 |
