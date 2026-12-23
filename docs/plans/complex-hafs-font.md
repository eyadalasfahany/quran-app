# The King Fahd Complex's Hafs font for every verse

Decision: ADR 0142. Rule of the work: stored text, word mapping, timings and tajweed offsets do not change; only drawing does.

- [x] 1. Choose the font and measure Tanzil's text in it (23 Dec 2026)
- [x] 2. Write the draw-time glyph map and compare it with the Complex's text (23 Dec 2026)
- [x] 3. (23 Dec 2026) Bundle the font, apply the map in `QuranText`, `RecitedWords`, the Skia paragraph and the share image
- [x] 4. (23 Dec 2026) Tests: the map over all 6,236 ayahs, font coverage, recited word, tajweed runs, guard against raw use
- [x] 5. (23 Dec 2026) Credits: Sources screen, website
- [ ] 6. **Developer, before release:** look on an iPhone and an Android phone at
  - Reading and Focus, with tajweed colours on and off
  - word-by-word recitation (the pill sits on the right word), and Now Playing
  - share as image, ayah of the day, tafsir and word-meaning sheets, a Quran dua
  - 2:72, 11:41, 12:11, 17:7, 41:44 and 52:37 against a printed Madinah mushaf
- [x] 7. (23 Dec 2026, before the device look in steps 6 and 11, at the developer's request) Released as an EAS Update with steps 9 and 10: iOS group `52b6f188-ade2-4400-8dea-f900384e779e`, Android group `e9087abb-9b1d-421d-a7bd-7d70bf2e885e`. Android was published to the 1.0.8 store runtime by name, since `google-services.json` is not in the cloud checkout. Was: release as an EAS Update (no native package added; compare the fingerprint first)

## Next, after Hafs (developer, 23 Dec 2026; ADR 0100)

- [x] 8. (23 Dec 2026) Step plan: how each riwayah's text and font are delivered, the ayah map, what follows the riwayah and what stays Hafs
- [x] 9. (23 Dec 2026) Shu'bah in Reading and Focus (same ayah numbers as Hafs)
- [x] 10. (23 Dec 2026) Warsh and Qalun (6,214 ayahs, with the ayah map)
- [ ] 11. **Developer, before release:** check each text against an authorised printed mushaf

### Reuse (developer, 23 Dec 2026: «make sure everything implemented is reusable and if we can reuse something lets do that»)

| Need | Reuse | New |
|---|---|---|
| Drawing a verse | `QuranText`, `RecitedQuranText`, `SkiaQuranText`, `quranGlyphChildren` | a riwayah option on the same components; no second verse component |
| Font per riwayah | the theme's Quran font and the runtime loading of `features/reader/mushaf/fonts.ts` | one lookup, riwayah to font |
| Download, verify, install, remove | `core/mushaf-pack` (installed store, file hash, paths, auto-download) | one reader for the text pack; shared parts are moved out, not copied |
| Server pack | `ResourceGroup`, `SqlitePackWriter`, the pack builder and manifest route, `content:ensure-packs` | one importer that takes the riwayah as input, used for all three |
| Reading and Focus | the same screens and rows, fed by one verse source | the verse source chooses Hafs or the riwayah's pack |
| Tafsir | `TafsirPanel`, through the ayah map | the line naming the Hafs ayah |

Adding another riwayah later means adding its files and one entry in the riwayah list.

### The same features for every riwayah (developer, 23 Dec 2026: «Same that will work on Hafs will have to work on the others»)

Measured the same day: each riwayah's text in its own font, all ayahs, in Skia at phone, largest Focus, landscape and iPad sizes: no missing glyph, no empty ayah, no line past the edge, a box for every word.

Two features need data as well as code, so each stays hidden for a riwayah until its data exists, and never uses Hafs data in its place:

- **Recited word:** word timings per riwayah. In the repo: one Warsh recitation (`recitation-timings/itqan/17`), 25 surahs, 328 of 330 ayahs with word timings. None for Shu'bah or Qalun.
- **Tajweed colours:** `tajweed.db` is Hafs only.

### Reciters and tajweed for the other riwayat (developer, 23 Dec 2026)

- **Tajweed colours:** skipped for Shu'bah, Warsh and Qalun. The option is hidden while one of them is shown.
- **Warsh reciter (Itqan 17):** skipped by the developer the same day; he stays held back. So no riwayah but Hafs has a recited-word highlight for now.

### Shamarly (asked by the developer, 23 Dec 2026)

Fanar's only Shamarly item is `azhari-mushaf-shamerly` (asset 177, King Fahd Complex, CC BY-NC-ND, 91 MB). It is not a font and not another riwayah: it holds 521 page images of a **Hafs** mushaf in the Azhari layout, plus 521 word-meaning images. It could be a second Hafs page design in the Mushaf view (like Madinah), with its own page numbering and new ayah/word positions to make. It cannot serve Reading, Focus or the share image. **Skipped for now (developer, 23 Dec 2026).**

### Test checklist (developer, 23 Dec 2026)

**Automatic, before every push**

| # | Check | Catches |
|---|---|---|
| A1 | Tanzil checksum; the SHA-256 of each riwayah's text and font | a changed letter |
| A2 | Every ayah through the draw-time map: same length, words and tajweed runs | highlight or colour on the wrong letter |
| A3 | Every ayah of all four laid out at phone, largest Focus, landscape and iPad sizes | missing glyphs, empty ayahs, cut lines |
| A4 | Reading and Focus show the whole ayah: font missing, before layout, after rotation and back, tajweed on and off | the old "text does not appear" bug |
| A5 | A test that fails when a component uses the Quran font without the shared map | a screen that was missed |
| A6 | Pack install: cut download, wrong checksum, no network, no space, app killed half-way, reinstall | crashes; half-installed text |
| A7 | Riwayah switch in Reading, in Focus and while audio plays; fallback to Hafs is labelled | one riwayah's text in another's font; a wrong label |
| A8 | Ayah map: every riwayah ayah has at least one Hafs ayah and every Hafs ayah is reached (named cases: Fatiha, 2:1, Ayat al-Kursi) | tafsir of the wrong ayah |
| A9 | Upgrade from the released app: bookmarks, highlights, khatma, last place unchanged | lost user data |
| A10 | Full mobile and API suites, lint, types, expo-doctor | everything else |

**On devices (developer): iPhone, iPad, one recent and one old Android phone**

| # | Do | Expect |
|---|---|---|
| D1 | Open Reading and Focus cold, tajweed on, then off | text at once, no blank |
| D2 | Rotate both ways; iPad split view | same ayah, nothing cut |
| D3 | Play with word-by-word; pause, seek, next surah, lock and unlock | highlight on the word being recited |
| D4 | Open 2:282, 2:1, 1:1, 9:1, 112 at the smallest and largest text size | no overlap or clipped marks |
| D5 | Share one ayah and a range as image, light and dark | same font as the app |
| D6 | Scroll Reading fast through al-Baqarah for a minute | no freeze, no blank rows |
| D7 | Choose each riwayah on Wi-Fi, then offline, then after deleting the app | download, honest fallback, no crash |
| D8 | VoiceOver and TalkBack on one ayah | reads as before |
| D9 | Compare a sample of ayahs per riwayah with a printed mushaf | same text |

### Release (developer, 23 Dec 2026: «finish everything, push to main, create an OTA»)

Authorised: push to `main`, the API deploy that follows, the packs, and an EAS Update to production. Every test run has a time limit; a run that passes it is stopped, split and run again, never waited on. No staged rollout (few users).
