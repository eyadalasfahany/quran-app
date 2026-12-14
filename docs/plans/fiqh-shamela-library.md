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

## Open (developer)

- The app shows `citation`; the label «ترقيم الشاملة» is in that string. A separate field in the contract is a later
  change if the app should style it.
- Rights: modern works (fatwas, theses, Ibn Baz and Ibn Uthaymeen) are cleared before any release, as for batch 4.
