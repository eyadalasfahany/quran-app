# Taybah store screenshots

120 finished screenshots: 6 store sizes × 2 languages × the same 10-slide journey. Every app screen is a real capture of the running app (iPhone 17 and iPad Pro 13" simulators, location al-Madinah), and Quran text appears only inside those captures.

```bash
docs/branding/app-store-assets/store-screenshots/generate.sh             # everything
docs/branding/app-store-assets/store-screenshots/generate.sh --only ipad  # one set
docs/branding/app-store-assets/store-screenshots/generate.sh --slide 09-seerah  # one slide, every size
```

Needs Google Chrome and ImageMagick. Captions live in `sources/manifest.json`; the layout (header, device frame, star pattern, green slides 01 and 08) in `sources/compose.py`; the captures in `sources/raw/` as `{iphone|ipad}-{ar|en}-<slide>.png`.

## Where each set goes

One folder per device at the top level, each with `ar/` and `en/`.

| Folder | Size | Upload to |
| --- | --- | --- |
| `iphone-6.3/{ar,en}` | 1206 × 2622 | App Store Connect → iPhone 6.3" (Arabic page / English page) |
| `ipad-13/{ar,en}` | 2064 × 2752 | App Store Connect → iPad 13" |
| `watch-ultra/{ar,en}` | 422 × 514 | App Store Connect → Apple Watch (Ultra 4 size; the only size needed). Captured on the Apple Watch Ultra 3 simulator (watchOS 27.2) paired with the iPhone 17 simulator, with live data from the phone app. 4 slides (`watchSlides` in the manifest) |
| `iphone-duo/{ar,en}` | 2007 × 2853 | App Store Connect → iPhone Duo (inner display, portrait). Composed from the iPad captures: the iOS 27.1 runtime the Duo simulator needs isn't installed |
| `android-phone/{ar,en}` | 1080 × 1920 | Play Console → Main store listing → Phone screenshots (default ar, en-US translation) |
| `android-tablet-7/{ar,en}` | 1080 × 1920 | Play Console → 7-inch tablet screenshots |
| `android-tablet-10/{ar,en}` | 1440 × 2560 | Play Console → 10-inch tablet screenshots |

## The journey (upload in this order)

| # | Screen | Arabic headline | English headline |
| --- | --- | --- | --- |
| 01 | Reader (hero, green) | مصحفك، بخشوع وهدوء | Your Mushaf, in calm |
| 02 | Recitation, recited word highlighted | اقرأ مع القارئ كلمةً كلمة | Recite along, word by word |
| 03 | Tafsir | تدبّر باثني عشر تفسيرًا | Reflect with 12 tafsirs |
| 04 | Prayer times | مواقيت صلاتك أينما كنت | Prayer times, wherever you are |
| 05 | Qibla | القبلة بدقة | Find the Qibla |
| 06 | Azkar | أذكارك من حصن المسلم | Your daily Azkar |
| 07 | Khatma | ختمتك ووِردك اليومي | Complete your Khatma |
| 09 | Seerah map | السيرة على الخريطة | The Seerah, on the map |
| 10 | Fiqh, empty chat | اسأل في الفقه | Ask about fiqh |
| 08 | Menu (closing, green) | مجاني، بلا إعلانات ولا حساب | Free. No ads. No account. |

Upload `09-seerah`, then `10-fiqh`, before `08-privacy`. The closer stays last. Apple allows 10 screenshots. Play Console allows 8, so drop some there if the set is already full.

## Apple Watch journey

| # | Watch page | Arabic headline | English headline |
| --- | --- | --- | --- |
| 01 | Next prayer (green) | صلاتك القادمة على معصمك | Your next prayer, on your wrist |
| 02 | Today's prayer times | مواقيت اليوم بنظرة | Today's prayer times |
| 03 | Misbaha | المسبحة في يدك | A misbaha on your wrist |
| 04 | Azkar status (green) | تابع أذكار يومك | Follow your daily Azkar |

Watch captures (`sources/raw/watch-{ar,en}-<slide>.png`) come from a Debug build: `simctl launch <watch> com.taybahapp.taybah.dev.watchkitapp -watchPage <0|1|10|3> -taybah.watch.sibha.count 20 -taybah.watch.sibha.round 2`. The phone app's language sets the watch language. watchOS ignores `simctl status_bar`, so the watch clock shows the capture time.

## Known limits

- Google Play sets are composed from the iOS captures (no Android emulator was available); re-capture on Android for a native status bar and tab bar.
- The Qibla captures show "Compass accuracy: Low" because a simulator has no compass.
