# Quiz questions (ADR 0140)

- **Owner:** «المعلمة», the quiz bank of الدرر السنية ([dorar.net/m3lama](https://dorar.net/m3lama)). **No written permission yet:** the
  developer accepted the risk on 23 Dec 2026. If Dorar objects, withdraw the pack and delete the imported rows.
- **Copy read:** [rn0x/IslamicQuizAPI](https://github.com/rn0x/IslamicQuizAPI), commit `79444fec75af518e4d531b6b9ebd371d8057b776`,
  `database/database.json`, SHA-256 `3e0318c8ae9fcb53dcdb841325457a97ebe6dd72a87fc7fe63df0ce4d3ddd335`. The pin and the URL are in
  `apps/api/config/quiz.php`. The copy's MIT licence is its author's, not Dorar's.
- **No list of questions is committed.** The API downloads the pinned file into the source cache (`storage/app/private/sources/quiz`),
  checks its SHA-256, and picks the 1,000 questions by code (`App\Domains\Quiz\Services\QuestionPicker`) into MySQL
  (`quiz_categories`, `quiz_questions`, `quiz_options`). The category map and the level shares are in `config/quiz.php`.
- **A key is `<topic>/<level>/<id>` and never changes**, because phones store it. Question ids are assigned at import, in category, level
  and pick order.
- **Question text is not committed:** this repository is public. The importer stores the bank's text byte for byte.
- **No content review** (developer, 23 Dec 2026). Nothing is reworded and nothing is generated; `explanation` stays null.
- **Verse links:** `verse_key` is filled only when a quoted fragment is found in exactly one ayah (or one ayah of the surah the link names);
  otherwise it stays null. The rule is in `App\Domains\Quiz\Services\VerseLinker`.
- **Links:** the app shows only `dorar.net` links; the other links show the credit with no link.
