# Tafsirs from QUL (ADR 0144)

| File | Book | QUL page | Ayahs with text |
|---|---|---|---|
| `biqai-nazm-al-durar.jsonl.gz` | «نظم الدرر في تناسب الآيات والسور», برهان الدين البقاعي (ت 885 هـ) | https://qul.tarteel.ai/resources/tafsir/498 | 6,236 |
| `ibn-juzayy-al-tashil.jsonl.gz` | «التسهيل لعلوم التنزيل», ابن جزي الكلبي (ت 741 هـ) | https://qul.tarteel.ai/resources/tafsir/491 | 5,439 |

- **Licence:** each QUL page said «Public domain» on 24 Dec 2026.
- **Downloaded from:** the per-surah copy of QUL's data at `https://github.com/spa5k/tafsir_api`, commit `311a038bf532fa84566ca1bb2cdbeb210da3d5ed`, folders `tafsir/nazam-al-durar-al-biqa-i` and `tafsir/tafsir-ibn-juzay`, on 24 Dec 2026. QUL's own files need an account.
- **Format:** one JSON object a line, `surah`, `ayah`, `text`, in mushaf order; the text is byte for byte the source's. The SHA-256 of each file is in `config/tafsirs.php`.
- **Checked against the printed books** (OpenITI `Shamela0009098`, `Tafsir02025` for al-Biqa'i; `Tafsir02088`, `Shamela0023626` for Ibn Juzayy; read only, nothing taken from them), letters only:
  - Ibn Juzayy: no passage of the book is missing. The 797 ayahs with no text are ayahs he does not comment on. The 64:11 passage is repeated under 64:18, where the book has nothing, so 64:18 is left without a passage. QUL does not include his introduction.
  - Al-Biqa'i: every long passage of the book is there. About 1,000 letters around 29:33–37 read differently or are absent.
- **Removed on import:** al-Biqa'i's 10,715 printed page numbers, `(p-١٧)`. Nothing else.
