# Nearby mosques map (plan)

Status: map picture accepted 17 Dec 2026 (`react-native-maps`, hybrid, store build 1.0.7) · ADR: `docs/adr/0122-nearby-mosques.md` · Frames approved 17 Dec 2026. The map screen shows the position, the qibla line, and pins when the API list is available. The list is read from the `mosques` table. `mosques:import` fills that table from a JSON extract (`MOSQUES_EXTRACT_PATH`) and the scheduler runs it on the 1st of each month at 03:00 UTC. An empty table leaves the map up with no pins. The public Overpass server is not a backend, and the monthly run does not download it. A local Rehab extract (5 km, gitignored) is the import source in development.

The developer asked (17 Dec 2026) for a card on the Menu screen with a map that lists the mosques around the reader, like the one in the Golden Quran app: a satellite map, the qibla line from the reader's position toward Makkah, the nearest mosque by name and a count such as «٥ مساجد قريبة». The wish was every mosque Google Maps knows, without paying for Google Maps.

## Rests on

- Non-negotiable #2: the app calls only our API and a short list of hosts. A map SDK or a place search on the device adds hosts (Apple's or Google's), so it needs an ADR.
- Non-negotiable #4 (offline-first): the card is online-only, which is fine for a lookup, but it must say so honestly when offline and never block another screen.
- Non-negotiable #5 and #7: layout by window class, all copy in i18n.
- Frames first (ADR 0087): the card and the full-screen map are drawn in `screens/frames/` and approved before UI code.
- `apps/mobile/CLAUDE.md`: a native package means a store build, not an OTA.

## What exists today

- **Qibla** (`src/features/salah/screens/QiblaScreen.tsx`, `src/features/salah/components/Qibla*.tsx`): the compass, bearing and «no location» state. The map's qibla line can reuse its bearing.
- **Location:** `expo-location` is installed (`apps/mobile/package.json`). `react-native-maps` is installed. The map screen reads the phone's GPS, not the prayer screen's manual city.
- **Map screen:** `app/mosques.tsx` renders `src/features/mosques/screens/MosquesMapScreen.tsx`. Hybrid map, provider left unset (Apple on iOS, Google on Android), user position, qibla polyline. Pins, the nearest card and the sheet appear when `GET /api/v1/mosques` returns a list. Offline, location refused, and an empty neighbourhood each have their own state.
- **Menu:** the worship list's first row opens `/mosques`.

## What was checked (17 Dec 2026)

### Google

- **Maps SDK (the map and satellite view):** free with no monthly cap on iOS and Android, but a Google Cloud billing account with a card is still required. Custom markers, our own pins, a polyline for the qibla line and a restyled street map (including dark mode) are all allowed. Satellite imagery cannot be restyled. Sources: [Geoapify, "Is Google Maps API free"](https://www.geoapify.com/is-google-maps-api-free/), [Lobstr, "Google Maps API pricing"](https://www.lobstr.io/blog/google-maps-api-pricing).
- **The map SDK cannot list or count its own places.** Google's mosque icons are part of the map picture; the SDK only reports the one place a user taps (name, Google id, position). So «nearest», distance and «٥ مساجد قريبة» need a list from a search.
- **Places API, Nearby Search** (type `mosque`, sorted by distance, up to 20 per request): since 1 March 2025 each product has a monthly free cap; Nearby Search is "Pro", 5,000 free requests a month, or 1,000 if richer fields (rating, hours, phone) are asked for. Then roughly $32–40 per 1,000 according to blogs (not checked on Google's own price list). Sources: [Google, pricing categories](https://developers.google.com/maps/billing-and-pricing/pricing-categories), [Datapika, "Google Maps API pricing"](https://datapika.com/blog/google-maps-api-pricing).
- **Google's terms:** place names may not be stored (only the place id, and a position for up to 30 days), so each card opening that shows names is a new request; Google place data may not be shown on a non-Google map. Example: 1,000 people opening the card once a day is about 30,000 requests a month, about $800–1,000 a month.
- A hard daily quota (about 160 requests) in Google Cloud keeps the bill at zero; past it the card would have to fall back to another source for the day.

### Expo

- `expo-maps` draws Apple Maps on iOS and Google Maps on Android and has no place search ([Expo Maps docs](https://docs.expo.dev/versions/latest/sdk/maps/)). `expo-location` gives the position, not places. `react-native-maps` can use Google on both platforms.

### Apple (iOS only)

- **MapKit local search** (`MKLocalSearch`) runs on the device, free, no key. I found no mosque category in Apple's place categories (Apple's pages did not load), so it is a text search ("mosque", "masjid", «مسجد», «جامع»). Developers report it sometimes errors or differs from the Maps app ([Apple forums 781634](https://developer.apple.com/forums/thread/781634), [Apple forums 728638](https://developer.apple.com/forums/thread/728638)). Source on the feature: [Apple, interacting with nearby points of interest](https://developer.apple.com/tutorials/data/documentation/mapkit/interacting-with-nearby-points-of-interest.md).
- **Apple's terms** (Apple Developer Program License Agreement, Attachment 6, "Apple Maps Service"): results may be shown only on an Apple map, with the map on screen (not a list on its own), Apple's logo and legal link visible; no storing beyond brief temporary use, no server copy, no database built from them, never on Google or OpenStreetMap maps. Free; Apple may throttle an app that overloads the service (no number published).
- Expo does not expose this search, so it needs a small native module of our own (store build).
- **Likely what Golden Quran does on iPhone:** its card looks like Apple's satellite imagery, and «Rehab City Hall Mosque» (an English name in an Arabic screen) fits Apple's place data in Egypt. Not confirmed; their Android version was not checked.

### OpenStreetMap (both platforms, free)

- Mosques are `amenity=place_of_worship` + `religion=muslim`, fetched with an Overpass query. Licence ODbL (credit «© OpenStreetMap contributors»; a stored copy of the data is a database under ODbL).
- **Coverage check around Rehab** (centre 30.0585, 31.4920), 17 Dec 2026, from the one public Overpass server that answered (its data dated 31 May 2026; overpass-api.de and two mirrors failed):
  - 21 mosques within 3 km, 8 within 1.5 km.
  - 15 named, 6 unnamed (would show as «مسجد»).
  - Names mixed: some Arabic only, some English only, some both.
  - Nearest: 107 m «مسجد بلال بن رباح», 397 m unnamed, 614 m «Al Hedaya», 1.1 km «مسجد درة القاهرة», 1.2 km «Al Sayyida Aisha», 1.2 km «المسجد الاحمر», 1.4 km unnamed, 1.5 km «جامع طلعت مصطفي».
  - «Rehab City Hall Mosque» from the Golden Quran screenshot was not found under that name (may be one of the unnamed ones, or missing).
- Read: good enough for a nearest mosque and pins; likely fewer mosques than Google in a planned city; unnamed and English-only names look rough in an Arabic UI.

## Options

| | iPhone | Android | Running cost | Same list on both |
| --- | --- | --- | --- | --- |
| **A. OpenStreetMap only** (our API caches an Overpass extract; any map) | OSM | OSM | none | yes |
| **B. Apple on iPhone, OSM on Android** | Apple map + Apple search | OSM on Google or OSM map | none | no |
| **C. Apple on iPhone, Google on Android** | Apple map + Apple search | Google map + Places (quota-capped, OSM fallback) | 0 within the cap | no |
| **D. Google on both** | Google map + Places | Google map + Places | paid past 5,000 a month | yes |

Rules that hold for every option: Google results only on a Google map, Apple results only on an Apple map, neither stored.

**Accepted picture (developer, 17 Dec 2026):** `react-native-maps`. Apple Maps on iPhone, Google Maps on Android, hybrid (satellite with labels). The mosque list stays ours, not Google's place search. Ships in store build 1.0.7.

## Apple check result (17 Dec 2026, this Mac)

`swift docs/plans/mosque-map/apple-mosques.swift` against Rehab (30.0585, 31.4920):

- Each of "mosque", "masjid", «مسجد» and «جامع» returned 25 hits, then **0 within 3 km** and 0 within 1.5 km.
- A follow-up print of the "mosque" hits put them about 110 km north (Ghanam Mosque, Alqady Mosque, مسجد الصديق, and others around 31.04, 31.37). The region passed to MapKit was not the area that came back.
- This SDK has no `MKPointOfInterestCategory.mosque`.

OpenStreetMap's same-day check remains the fuller local list: 21 within 3 km, 8 within 1.5 km.

## Build

Hybrid map, both platforms, mosque list from our API. iPhone draws Apple Maps with no key. Android draws Google Maps. The library is `react-native-maps`. The phone does not call Overpass or OpenFreeMap. Google's key is `GOOGLE_MAPS_ANDROID_API_KEY` at build time, restricted to the Android app, and is not committed.

What the reader sees, once the frames are approved:

- On the Menu, a full-width card at the top of the worship section (`MenuScreen`, `menu-section-worship`): a small map, the nearest mosque's name, its distance, and the count within 1.5 km.
- The card opens a full-screen map of the same 1.5 km: the reader's position, a pin per mosque, a line toward the qibla (`qiblaBearing` in `apps/mobile/src/features/salah/data/prayer-times.ts`), and the same nearest line. The map fills the window, so a taller window shows a taller map. On the expanded window the sheet sits at the side and the map fills the rest. The drawing in the frames is a stand-in; the app uses Apple Maps and Google Maps.
- A tap on a pin opens a sheet on that map: the mosque's name, its distance, and a button for each maps app the phone can open (Apple Maps, Google Maps). Same idea as WhatsApp's place sheet. No directions inside Taybah. The sheet shows only the name and the distance; the list has no address, phone, or hours.
- Offline, or location refused: the card stays in the Menu and says so. The rest of the Menu still works. Same idea as the qibla screen's missing-location state.

## Decided (developer, 17 Dec 2026)

1. 1.5 km for the count and for the map. Not a wider map.
2. A pin opens a sheet with the name, the distance, and buttons to open that point in Apple Maps or Google Maps. A button is shown only when that app can open the link.
3. The Android key is in the EAS production environment as `GOOGLE_MAPS_ANDROID_API_KEY`.

## Still open

1. The location sentence is set (developer, 17 Dec 2026): prayer times, the qibla, and getting nearby mosques. The Menu map strip is 176 pt on a phone and keeps that ratio on a wider window, including iPad. The frame stays 128 px.

## Steps

Each step is its own review. No app UI before the frames are approved (ADR 0087). This is not part of store build 1.0.6.

- [ ] 1. Developer accepts or amends ADR 0122. On acceptance, add the two hosts to the spec's host list and the library to `docs/content-plan.md`.
- [x] 2. Frames, approved 17 Dec 2026: `MenuMosques` (the card on the Menu), `MosquesMap` (full screen, 1.5 km), and `MosquesMapSheet` (name, distance, Apple Maps and Google Maps buttons). States: loaded, offline, location refused, no mosques in range. Light, dark, English and the other window sizes are derived. No app code in this step.
- [x] 3. API (17 Dec 2026). A public `GET /api/v1/mosques` under `apps/api/app/Domains/Mosques/`, lat and lng required, radius default 1500 m and capped. The list is read from a JSON extract this server hosts (`MOSQUES_EXTRACT_PATH`). The public Overpass server is not called (ADR 0122). The response is `{ available, attribution, mosques: [{ id, name, lat, lng, distance_m }] }`. `name` is `name:ar`, otherwise the name that is there, otherwise null. `available` is false when the extract is missing, which is not the same as an empty neighbourhood. Results are capped. The cache key rounds lat and lng to 3 decimal places and lives in Redis for a short time; nothing is written to MySQL. Pest covers the Arabic name, a null name, a point outside the radius, the cache, a missing extract, and a bad coordinate. OpenAPI is regenerated.
- [ ] 4. App data, no map yet. `src/features/mosques/` loads that endpoint. Tests: offline returns the offline state without a request; a null name is not replaced with a made-up mosque name; the list is ordered by distance.
- [ ] 5. App UI from the approved frames only. `react-native-maps`, `mapType="hybrid"`, no `provider` on iOS so it stays Apple Maps. The card, the map, the qibla line, the mosque sheet, and the location prompt. New components each have their own test file (render, RTL, the accessibility label). Location strings updated in `plugins/with-ios-purpose-strings.js` and `app.config.ts`.
- [ ] 6. Store build 1.0.7 of both platforms. Not an OTA: the package changes the fingerprint. Privacy labels mention precise location used to search for mosques. Do not rebuild 1.0.6 from this tree.

## Re-running the Apple check

`docs/plans/mosque-map/apple-mosques.swift` searches Apple Maps around a point. No key and no location permission: the search is given a region. Each query returns at most about 25 items, so four wordings are merged. Needs Xcode or its command-line tools.

```bash
swift docs/plans/mosque-map/apple-mosques.swift                 # Rehab (30.0585, 31.4920)
swift docs/plans/mosque-map/apple-mosques.swift 30.06 31.49     # another point
```
