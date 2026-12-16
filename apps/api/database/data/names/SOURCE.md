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
| Data file SHA-256 (after N2) | `c75ef5969dbf62ea5732a3c8d2291ca8dc45920d2464c06564cbdb9683161e6b` |
| AlAdhan diff-only check date | |
