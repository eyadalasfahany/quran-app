# 0144: Two tafsirs from QUL: al-Biqa'i and Ibn Juzayy

- **Status:** Accepted (developer, 24 Dec 2026: «Add both tafsirs»)
- **Related:** ADR 0014 (study content), 0102 (tafsir catalogue), 0123 (committed content files)

## Context

The developer asked for «نظم الدرر» (al-Biqa'i) and «التسهيل» (Ibn Juzayy). Quran Foundation has neither. QUL (Tarteel's Quranic Universal Library) has both, split by ayah, and marked each «Public domain» on 24 Dec 2026.

## Decision

1. **Source.** The text of QUL resources 498 and 491 is committed under `apps/api/database/data/tafsirs/`, byte for byte, pinned by SHA-256. `SOURCE.md` there has the origin, licence and checks.
2. **Import.** `tafsirs:import` writes them as ordinary `tafsirs` resources of the source `qul`, so packs, the manifest and the app treat them like the others. It runs at every start before `content:ensure-packs`, and writes nothing when a book is unchanged. The nightly Quran Foundation sync only touches its own source. Another tafsir is a file and an entry in `config/tafsirs.php`.
3. **The words are not changed.** Only al-Biqa'i's 10,715 printed page numbers, `(p-١٧)`, are removed. Blank lines become paragraphs. Consecutive ayahs with the same text are one passage that names its range.
4. **Ayahs with no text stay empty.** Ibn Juzayy does not comment on 797 ayahs; the app shows «لا يوجد في هذا التفسير مقطع لهذه الآية». QUL repeats his passage on 64:11 under 64:18, where the book has nothing, so 64:18 is empty too.
5. **Credit.** The passage's credit names the author and the library: «عبر QUL» for keys that start with `qul-`, «عبر Quran Foundation» for the rest. The sources screen lists QUL.

## Consequences

- Packs: al-Biqa'i 6.7 MB, Ibn Juzayy 1.0 MB, each downloaded only when chosen. The app binary does not grow.
- An app without this change would credit Quran Foundation for these two, so the app update goes out before the API.
- Known difference: about 1,000 letters around 29:33–37 of al-Biqa'i read differently from, or are absent against, the printed-book copy. Ibn Juzayy's introduction is not in QUL's data.
