# Redesign v2 · Step 11 brief: website (taybah-app.com)

ADR 0116. Read `website/CLAUDE.md` first and follow it (source vs generated files, both languages, the three scripts).
Runs after Home, Player and Menu are built (steps 2b–2d), because the screenshots come from the new app.

## 1. Look (`website/assets/css/site.css` and the source `*.html` pages)

Restyle to the v2 look, from the v2 tokens (`packages/design-tokens/src/colors.ts`) and `screens/screens.css` `.v2*`:
page `surfacePage` cream (`#f7f3ea` light; dark scheme via `prefers-color-scheme` with the dark tokens), cards
`surfaceRaised` with a 1 px `cardStroke` border and radius 24, gold card gradient (`surfaceRaised → cardGradientEnd`),
brand-green pill buttons, gold eyebrows and links, Amiri headings, IBM Plex Sans Arabic body (fonts already in
`assets/fonts`). The home hero uses the day sky gradient (`heroDayTop → heroDayMid → heroDayBottom`) with
`design-assets/home-v2/mosque.svg` copied to `website/assets/images/` (vector, unchanged bytes). Feature tiles use the
`V2IconTile` look (green gradient square, cream icon). Keep every page's structure, URLs, SEO blocks and nav; no new
dependency, no build step.

## 2. Every feature listed (`index.html` features section and `features.html`)

The list must match what the shipped app does today, no more (website rule: no unshipped claims). Check each against
the app before writing: mushaf/reading/focus with tafsir; listening with word-follow; prayer times, adhan and Qibla;
azkar with counter and reminders; Misbaha; duas; the full hadith collections; the Seerah map and timeline; Hijri
calendar and moon; khatma and daily goals; My Quran (bookmarks, highlights, notes); search; widgets (iPhone and Android)
and Apple Watch; the fiqh assistant «اسأل في الفقه» (only if it is live in production at the time: check
`GET /fiqh/status`; otherwise leave it out); the app tour. Names of Allah stays out (not shipped in the Menu).
Both languages for every line.

## 3. Screenshots (`website/assets/images/app/`)

Replace `ar-0N-*.webp` / `en-0N-*.webp` (same file names, same sizes as today, WebP under 60 KB each where possible)
with screenshots of the **running app** in the v2 look (iPhone 17 simulator or the Android emulator, `xcrun simctl io
booted screenshot` / `adb exec-out screencap -p`), never frame renders: hero = Home, recitation = Player, tafsir =
reader with tafsir, salah = Salah, qibla = Qibla, azkar = Azkar, khatma = Khatma, home = Menu. iPad and Watch images
stay until their screens are redesigned. Each image's `alt` describes what is on it, in both languages.

## 4. Checks

`python3 scripts/inline-icons.py`, `python3 scripts/build-seo.py`, `python3 scripts/build-seo.py --check` (must pass);
open `index.html` and `features.html` in Chrome at 390 and 1280 px, light and dark, Arabic and English; report
screenshots of each.
