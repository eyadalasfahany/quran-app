# Fiqh library: Shamela books (plan, 9 Dec 2026)

Source: Hugging Face `AuthenticIlm/Shamela4_Full_DB`, commit `07554bee488a12955dd5231d08487ae7ce767d1e`, five category
folders (14 Hanafi, 15 Maliki, 16 Shafi'i, 17 Hanbali, 22 fatwas), 484 books, in `spikes/fiqh-rag/data/shamela/`
(git-ignored). Authorised by the developer on 7 Dec 2026 (notes, «Decision»).

## Decisions (developer, 9 Dec 2026)

1. **All new books go in.** A book whose Shamela print is already in the library (an OpenITI copy of the same Shamela id)
   is not added again: 210 of 484. 274 remain. None is flagged `is_hidden`.
2. **Books with Shamela's own page numbers (38 by the card rule; 29 by a first looser count), «مرقم آليا» in the card) are included**, cited by Shamela's page number, labelled as
   Shamela's numbering, with a link to the Shamela page. Among them Ibn Uthaymeen's لقاء الباب المفتوح, فتاوى نور على
   الدرب and تعليقات على الكافي.
3. **Ibn Uthaymeen's الشرح الممتع على زاد المستقنع (10649) and الشرح الصوتي لزاد المستقنع (142264) go to the fatwas
   branch** (`source_type` fatwa, madhhab none), so the Ibn Baz / Ibn Uthaymeen priority applies to them.
   «Ibn Baz and Ibn Uthaymeen are very important» (developer).
4. **Sentence-break model runs in GitHub Actions** (`fiqh-breaks.yml`), not on the Mac.
5. **Embedding: DeepInfra** (`nvidia/Nemotron-3.5-Embed-1B-BF16`, the index's vectors), **appended to the live
   collection in place**; existing points untouched.

## What live Qdrant has that a fresh passage lacks

Every new point must carry what the live points carry (8–9 Dec 2026 additions):
- payload: every passage field, `row`, and `has_dalil_sign` (whole-word signs, `core/dalil_flag.py`);
- named sparse vector `bm25` (`core/sparse_text.py`);
- payload indexes (already on the collection): `source_type`, `madhhab`, `book`, `author`, `has_dalil_sign`, `row`,
  `id`, `next_id`.
Outside Qdrant: the quote-link store (`build_links.py`, keyed by passage) and the R2 source manifest.

## Author names

Shamela names authors short («ابن باز», «ابن عثيمين»); the library and `PRIORITY_AUTHORS` use the OpenITI names
(«عبد العزيز بن باز», «محمد بن صالح العثيمين»). The name is taken from the data: a Shamela author id whose print is
already in the library gets that library book's author string; any other author keeps Shamela's name. One rule, any
author; it keeps the priority rule and the source sheet's author facet working.

## Steps

- [x] 1. Fidelity check of the adapter on all 484 books (`inspect_shamela.py --all`, no API). → all pass; pages without a numbered volume in multi-volume books now uncited (14 Dec 2026)
- [x] 2. `core/shamela_books.py`: the selection rule in code (category → madhhab/source type, print already in library,
      hidden, auto-numbered), the developer's fatwas-branch books, the author map; tests.
- [x] 3. Loader: auto-numbered flag, a per-passage link to the Shamela page, author from the map;
      `Passage.page_numbering` and the citation label; tests.
- [x] 4. `build_library.py` reads the Shamela books after every earlier batch (rows above unchanged);
      `build_shamela.py` writes only the Shamela tail with the same code.
- [ ] 5. (code done 9 Dec 2026; run waits for the developer's commit and push) `fiqh-breaks.yml`: download the five folders at the pinned commit and build the Shamela tail; breaks artifact.
- [ ] 6. On the Mac: breaks from the artifact, the Shamela tail built (no model), fidelity tests.
- [x] 7. DeepInfra passage vectors match NVIDIA's (`check_embed_match.py`), a few requests. → cosine ≥ 0.9999, 3 requests (9 Dec 2026)
- [ ] 8. (code and tests done 9 Dec 2026) `append_qdrant.py`: start row = live max row + 1; embed (DeepInfra, limiter, cache), upsert with payload,
      `has_dalil_sign` and `bm25`; check a sample byte for byte and the count; no alias change.
- [ ] 9. Quote-link store rebuilt with the new passages (go-live item, R2 upload by the developer).
- [ ] 10. Search re-measured on dev and held-out (ask first).
- [ ] 11. Build log, notes, learning log.

## Batch 2: six Shariah categories (developer, 21 Dec 2026)

**Decision:** add every book of Shamela categories 11 أصول الفقه (252), 12 علوم الفقه والقواعد الفقهية (58), 18 الفقه العام
(208), 19 مسائل فقهية (429), 20 السياسة الشرعية والقضاء (100), 21 الفرائض والوصايا (28): 1,075 books in the catalogue,
about 1.5 GB at the same pinned commit (the first five folders: 3.0 GB). They have no single madhhab, so they are searched
in the **fatwas branch** (`source_type` fatwa, madhhab none), as الشرح الممتع already is. Same rules as batch 1: a print
already in the library is left out, Shamela-numbered books cited and labelled as such, hidden books refused.

**Row order:** the six folders come after `22__الفتاوى` in `CATEGORIES`, so the 394,589 Shamela rows already live keep their
numbers; the new books take rows from 807,667 (live max row 807,666 on 15 Dec 2026).

**Seen in the catalogue (no download):** 539 of the 1,075 authors died after 1350 AH or have no death year (rights cleared
before any release, as for batch 4). A title and card search for Shia, Zaydi and Ibadi markers found one clear non-Sunni
book (35182 الكافل بنيل السول, Zaydi usul); the other hits were names (أبو جعفر الطبري). The four madhhab folders never needed
a Sunni check; these do. Some books are not fiqh (e.g. السياسة للفارابي, رسوم دار الخلافة); kept unless the developer says
otherwise, because a hand list breaks the "one rule for any source" rule.

- [x] 1. `CATEGORIES` gains the six folders, fatwas branch; test pins the order (21 Dec 2026)
- [x] 2. Sunni-only rule (developer, 21 Dec 2026: option (a), «any book that is not sunni based, rule it out»): two blind
      Opus readers per book labelled all 1,075 from the card and their knowledge (`shamela_sunni_labels.json`, committed);
      a book joins only if both said Sunni; unsure, not Sunni or no label leaves it out. **1,042 kept, 33 out**; readers
      agreed on 1,062. Out: Zaydi, Mu'tazili and Imami works (35182, 6319, 7229, 12400, 675), non-fiqh (al-Farabi, court
      protocol, chancery manuals, memoirs), anonymous or unidentified authors, and rulers'-advice books where one reader
      was unsure (e.g. al-Mawardi's two, al-Ghazali's التبر المسبوك). The developer can restore any book by its label.
- [ ] 3. Nothing on the Mac (developer, 21 Dec 2026): after the developer's commit and push, `fiqh-breaks.yml -f
      target=shamela` (books downloaded on the runners), then `fiqh-shamela-append.yml -f breaks_run=<id>`: books
      downloaded on the runner, break caches merged, Shamela tests, `build_shamela.py`, `append_qdrant.py --resume`
      (DeepInfra). On failure or timeout it starts itself again (up to 6 attempts) and resumes after the live max row.
      Secrets added by the developer (21 Dec 2026): `DEEPINFRA_API_KEY`, `QDRANT_URL` (the 9 Dec public domain, still
      live), `QDRANT_API_KEY`.
- [ ] 4. Remove the Qdrant public domain after the append (developer, Railway).
- [ ] 5. Quote-link store rebuilt, R2 upload and redeploy; search re-measured on dev and held-out (ask first).

Rights of modern works: not checked now (developer, 21 Dec 2026).

## Open (developer)

- The app shows `citation`; the label «ترقيم الشاملة» is in that string. A separate field in the contract is a later
  change if the app should style it.
- Rights: modern works (fatwas, theses, Ibn Baz and Ibn Uthaymeen) are cleared before any release, as for batch 4.
