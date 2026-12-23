# 0122 — Nearby mosques

Date: 2026-12-17 · Status: **Accepted** for the map picture (developer, 17 Dec 2026: `react-native-maps`, satellite look, store build 1.0.7). Frames approved the same day. The mosque rows live in MySQL (developer, 17 Dec 2026). The JSON extract is the import source and is not committed. · Plan: `docs/plans/mosque-map.md`

## Context

The developer asked (17 Dec 2026) for a Menu card like Golden Quran's: a map of the mosques around the reader, a line toward the qibla, the nearest mosque by name, and a count such as «٥ مساجد قريبة». The wish was every mosque Google Maps knows, without paying for Google.

The survey is in the plan. Google's place search is free only up to a monthly cap, then paid, and its names may be shown only on a Google map and may not be stored. A Google map itself still needs a Cloud billing account. Apple's on-device search is free and has no mosque category in this SDK. A check on this Mac (17 Dec 2026, `docs/plans/mosque-map/apple-mosques.swift`, Rehab 30.0585, 31.4920) returned 25 hits per wording and none within 3 km: the nearest printed hit was about 110 km away. OpenStreetMap, queried the same day, had 21 mosques within 3 km and 8 within 1.5 km.

The app may call only our API and a short list of hosts (non-negotiable #2). A map library is native code, so this ships as a store build, not an OTA.

## Decision

1. **The picture is the platform map**, via `react-native-maps` (developer, 17 Dec 2026). iPhone uses Apple Maps with no key. Android uses Google Maps. The type is hybrid: satellite with roads and labels. This keeps iOS 16.4. `expo-maps` was rejected because it requires iOS 17.
2. **Google is the picture only.** Enable Maps SDK for Android. Do not enable Places, Geocoding or Street View. The Maps SDK map-load SKU is unlimited at no charge, but Google will not turn the key on until the Cloud project has a billing account. The key is restricted to `com.taybahapp.taybah` and the Play app-signing SHA-1, and it is read from `GOOGLE_MAPS_ANDROID_API_KEY` at build time. It is not committed.
3. **The mosque list is still ours**, not Google's and not Apple's. The same list on both phones. Names and positions are stored in the `mosques` table and are not bundled in the app. `mosques:import` replaces that table from a JSON extract (`MOSQUES_EXTRACT_PATH`). A missing or empty file leaves the table as it is. An empty table means the list is off, which is not the same as an empty neighbourhood. The API reads the table. The scheduler runs the import on the 1st of each month at 03:00 UTC; that run reloads the file and does not download OpenStreetMap. On Railway the file sits on the volume (`/app/storage/app/private`), so a redeploy keeps both the file and the rows. The pins are OpenStreetMap buildings. When a Wikidata mosque item is within 80 metres and it has an Arabic label, that label is stored and shown, even if the building already has a name in another language. An Arabic name already on the building is left as it is. When the building has no name at all, the label Wikidata has is shown unchanged (developer, 17 Dec 2026). A Wikidata point with no OpenStreetMap building that close is not added: Wikidata does not cover every OpenStreetMap mosque, and many of its extra points are only roughly placed. A building that still has no name is shown as «مسجد», from i18n. `name:ar` is preferred. The public Overpass server is not a backend for this app. Wikidata is queried when the extract is prepared, not on each search and not by the monthly import.
4. **The qibla line reuses** `qiblaBearing` in `apps/mobile/src/features/salah/data/prayer-times.ts`. The card count and the full-screen map both use 1.5 km (developer, 17 Dec 2026). The map fills the window: a taller window shows a taller map, and on the expanded window the sheet is a side panel. Tapping a mosque opens a sheet in Taybah: the name, the distance, and a button for each maps app the phone can open (Apple Maps, Google Maps), the same idea as WhatsApp's place sheet. This app does not navigate. The sheet does not invent an address, phone number, or hours; those are not in the list. The map drawn in the frames is a stand-in. The app draws Apple Maps on iPhone and Google Maps on Android.
5. **Location purpose strings** (developer, 17 Dec 2026) add nearby mosques to the prayer-times and qibla sentence. Arabic: «يحتاج طيبة إلى موقعك لعرض مواقيت الصلاة واتجاه القبلة، وللحصول على المساجد القريبة.» English: "Taybah needs your location to show prayer times and the qibla direction, and for getting nearby mosques." The Menu map strip is 176 pt on a phone. A wider card keeps that height-to-width ratio, so the iPad column is taller. The frame stays 128 px.
6. **Ship as store build 1.0.7**, not as an update to the 1.0.6 binary. The package changes the fingerprint.

## Consequences

- New hosts, from the phone: Apple's map service on iOS, and Google's map service on Android. The mosque list is served by our API. No OpenFreeMap host.
- A native package changes the fingerprint. The 1.0.6 binary already uploaded does not include this.
- The card is online-only. Offline and a refused location permission show an honest empty state and do not block the rest of the Menu.
- ODbL applies to the stored mosque rows. The response carries the attribution. Redis only caches a search for ten minutes.

## Amendment: the live position runs only on the open map (23 Dec 2026)

The menu card drew the map with the platform's live position dot. The menu stays mounted behind the other tabs, so the phone's location kept running (developer: "this will consume a lot of battery"). The card now draws the place the prayer times use, with no live dot, and never asks for permission. The full-screen map shows the live dot only while it is the focused screen and the app is in the foreground.

## Amendment: markers without frames, and a truthful qibla line (23 Dec 2026)

The developer asked for the location markers to be redrawn without frames, directly in the app. The frames `MosquesMap` and `MosquesMapSheet` still show the older pins; this amendment records the difference.

- **Mosque marker:** the bare mosque shape in green with a white edge, centred on the building. The arch around it is gone. Android gets it as the marker's own `image`: a picture inside a marker view loaded after Android's one-time snapshot, so 1.0.7 and 1.0.8 showed no mosques there. `scripts/generate-map-markers.mjs` draws the pictures. The nearest mosque, or the one whose sheet is open, is larger and gold.
- **Reader marker:** our own green dot with a light edge, the same on both phones and on the menu card. It replaces the platform's blue dot. On the open map `useLivePosition` moves it, and it stops when the screen loses focus or the app leaves the foreground. The menu card still never reads the phone's position.
- **Qibla line:** the great circle from the reader, along `qiblaBearing`, in gold. Two points alone gave a straight line on the flat map, about 40° off in New York.
- **Moving:** the list loads again after 250 m, and the map recentres after 1 km. Returning to the app reads the position again without taking the map or an open sheet away, and never repeats the permission question.
- **No fresh position:** the open map starts on the phone's last known place, the one the menu card shows, instead of waiting on GPS. A city chosen by hand is not used.
- **Credits:** the data credit sits on the nearest card. The card no longer covers the Apple or Google logo and legal link.
- **API cache:** it holds plain rows per cell, not the answer. The cache store does not rebuild objects, so the old entry never hit; and one reader's distances would have been served to their neighbours.
