# Quiz questions (ADR 0140)

- **Owner:** «المعلمة», the quiz bank of الدرر السنية ([dorar.net/m3lama](https://dorar.net/m3lama)). **No written permission yet:** the
  developer accepted the risk on 23 Dec 2026. If Dorar objects, withdraw the pack and delete the imported rows.
- **Copy read:** [rn0x/IslamicQuizAPI](https://github.com/rn0x/IslamicQuizAPI), commit `79444fec75af518e4d531b6b9ebd371d8057b776`,
  `database/database.json`; its sha256 is in `selection.json`. The copy's MIT licence is its author's, not Dorar's.
- **`selection.json`:** the 1,000 chosen keys, by category and level (1 easy, 2 medium, 3 hard), written by
  `tools/quiz/pick_questions.py`. A key is `<topic>/<level>/<id>` and never changes, because answers on phones refer to it.
- **No question text is committed:** this repository is public. The importer reads it from the pinned file and stores it byte for byte.
- **No content review** (developer, 23 Dec 2026).
- **Links in the 1,000:** 812 open the question's Dorar page, 81 only a section page, and 107 are shortened (`cutt.us`), on another
  host, malformed or empty. The app shows only `dorar.net` links; the others show the credit with no link.
