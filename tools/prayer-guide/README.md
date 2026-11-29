# Prayer-guide illustrations and words (ADR 0101)

## Illustrations

The developer's drawings: one man, in grey line art, for each prayer position and wudu step. The app downloads them
once from R2 (`https://audio.taybah-app.com/guide/v1/<id>.webp`) and keeps them on the device. They are not in the app
binary.

1. **Prepare.** Name, mirror and convert the drawings with `prepare_images.py`. It needs `pip install pillow`.

   ```bash
   python3 tools/prayer-guide/prepare_images.py <folder with the original PNGs>
   ```

   The script maps each original file to its step id (`SOURCES`), and mirrors the taslim drawing for the right side.
   It turns darkness into opacity (white paper becomes transparent), so the app can tint each drawing. It writes
   720 × 720 WebPs to `design-assets/prayer-guide/`, which the frames in `screens/` use too.
2. **Upload.** Commit the images, then run the GitHub workflow **Upload prayer-guide images**
   (`.github/workflows/upload-prayer-guide.yml`) from `main`. It syncs `design-assets/prayer-guide` to R2 bucket
   `quran`, path `guide/v1/`.
3. **Change an image later.** Files are cached as immutable. Upload the changed set under `guide/v2/` and point the app
   at it (`DEFAULT_BASE_URL` in `apps/mobile/src/features/prayer-guide/data/images.ts`, and the directory name there).

To test a dev build against local copies, set `EXPO_PUBLIC_PRAYER_GUIDE_IMAGES_URL` (for example
`http://localhost:8765`) and restart Metro.

## Words

`build_texts.py` copies each step's words, byte for byte, from the pinned OpenDua Hisn al-Muslim catalogue into
`apps/mobile/src/features/prayer-guide/data/texts.ts`.
