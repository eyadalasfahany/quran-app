# Prayer fiqh pack: import and production setup (ADR 0111)

Catalogue: `apps/api/database/data/prayer-fiqh/catalogue.json` (format in `SCHEMA.md` next to it).

## Source of the text

- **Arabic:** the PDF «فقه الصلاة / د سعد الخثلان — تلخيص محاضرات: وفاء متولي» (13 pages), transcribed word for word in the PDF's own order (7 Dec 2026). Diagrams are read top to bottom, right to left; each box is one item or one line.
- **Quran:** the one verse (al-Māʿūn 107:5) is a reference quote copied from the Tanzil simple text; `PrayerFiqhImportTest` fails if it drifts.
- **English:** a translation draft of the Arabic. The developer reviews it before the production import (ADR 0111 §5).

### Typo fixes in the Arabic (the only changes from the PDF)

| Page | PDF | Catalogue |
| --- | --- | --- |
| 1 | النافة | النافلة |
| 1, 8 | صلي الله عليه وسلم | صلى الله عليه وسلم |
| 2 | ماعدا تكبيرة الاحرام | ماعدا تكبيرة الإحرام |
| 2 | «التعوذ من أربع بعد التشهد الأخير» written twice in الأقوال | once |
| 3 | مُلصقاً لهما بهما | مُلصقاً لهما بها |
| 3 | مما يشوه عليه قلبه | مما يشوش عليه قلبه |
| 3 | أي/ وضع يده | أي: وضع يده |
| 4 | كأن يقرا | كأن يقرأ |
| 4 | Diagram (water missing: two choices, an arrow to the preferred one) | one line: «يقضي حاجته، ويتيمم – هذا هو الراجح، لأن …» |
| 5 | لا يُيطل | لا يُبطل |
| 7 | ال ًمصلي | المُصلي |
| 7 | قدر ممر شاه | قدر ممر شاة |
| 7 | ويدرؤوه | ويدرؤه |
| 8 | من أمرن | من أمر |
| 9 | سهى فلان | سها فلان |
| 9 | the verse inside the text | moved to the item's reference (Tanzil bytes) |
| 10 | بعد الغراغ | بعد الفراغ |
| 11 | بطلت صالنه | بطلت صلاته |
| 11 | بعد مفارقتة | بعد مفارقته |
| 11 | قال يرجع إليه | فلا يرجع إليه |
| 11 | الثنية | الثانية |
| 11, 12 | يتقين | يتيقن |
| 11 | قشك / قثم | فشك / ثم |
| 12 | وبني على غالب ظنه | وبنى على غالب ظنه |
| 12 | كأال يتذكر / انه يسقط | كألا يتذكر / أنه يسقط |
| 13 | يؤدي إلى الاختلاف على المأموم | يؤدي إلى الاختلاف على الإمام (**developer to confirm**) |
| 13 | الجلوس الذي زادها | الجلوس الذي زاده |
| 13 | ليقض / ليقضى | ليقضي |
| 13 | (سبحان ربي العظيم في الركوع) | (سبحان ربي العظيم) في الركوع |

To change the text: edit `catalogue.json`, bump `source_version`, add the change to this table, re-run the import.

## Local

```bash
cd apps/api
php artisan migrate
php artisan prayer-fiqh:import --build-packs
```

## Production

Order matters: the API pack must exist before the app update that shows it.

1. **Before release:** the developer approves the `PrayerGuideFiqh*` frames (ADR 0087), picks one placement (segment «أحكام» or `/prayer-guide/fiqh`, ADR 0111 §6) and deletes the other, and reviews the English.
2. **Check locally first:** `php artisan prayer-fiqh:import --dry-run` prints `topics 9, items 69, references 1`.
3. **Deploy the API** (push to `main`; Railway, `docs/runbooks/railway-release.md`). On start, `docker/start-web.sh` runs `migrate --force` (the `prayer-fiqh` source row and the three `prayer_fiqh_*` tables), then `prayer-fiqh:import --defer-pack`, then `content:ensure-packs`, which builds the pack. Nothing to run by hand. Check the deploy log for `start: prayer fiqh rows up to date`.
   - Manual fallback over `railway ssh`: `cd /app && php artisan prayer-fiqh:import --build-packs`. A second run with the same file prints `Status: unchanged`. If the build fails, nothing is written (one transaction).
4. **Check the manifest:** `GET https://app.taybah-app.com/api/v1/content/manifest` lists a resource with `"group": "prayer_fiqh"` and a pack URL.
5. **Release the app (OTA).** The change is JavaScript and a content.db migration, no native change. In `apps/mobile`:

   ```bash
   npx eas-cli fingerprint:compare   # must match the latest production build; otherwise make a store build
   npm run lint && npx tsc --noEmit && npm test
   APP_VARIANT=production EXPO_PUBLIC_API_URL=https://app.taybah-app.com \
     npx eas-cli update --channel production --environment production --message "How to pray: أحكام الصلاة"
   ```

6. **On a device:** open «كيفية الصلاة» → «أحكام». Topics appear after the next content sync (the pack installs with Azkar and Duas, no user choice). Older app builds ignore the new group.
