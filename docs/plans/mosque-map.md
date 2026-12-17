# Nearby mosques map (plan)

Status: research done, decisions open, no frames and no code yet · Started 17 Dec 2026 on `main` · ADR: none yet (needed before code: new outside hosts, a native module, privacy labels)

The developer asked (17 Dec 2026) for a card on the Menu screen with a map that lists the mosques around the reader, like the one in the Golden Quran app: a satellite map, the qibla line from the reader's position toward Makkah, the nearest mosque by name and a count such as «٥ مساجد قريبة». The wish was every mosque Google Maps knows, without paying for Google Maps.

## Rests on

- Non-negotiable #2: the app calls only our API and a short list of hosts. A map SDK or a place search on the device adds hosts (Apple's or Google's), so it needs an ADR.
- Non-negotiable #4 (offline-first): the card is online-only, which is fine for a lookup, but it must say so honestly when offline and never block another screen.
- Non-negotiable #5 and #7: layout by window class, all copy in i18n.
- Frames first (ADR 0087): the card and the full-screen map are drawn in `screens/frames/` and approved before UI code.
- `apps/mobile/CLAUDE.md`: a native package means a store build, not an OTA.

## What exists today

- **Qibla** (`src/features/salah/screens/QiblaScreen.tsx`, `src/features/salah/components/Qibla*.tsx`): the compass, bearing and «no location» state. The map's qibla line can reuse its bearing.
- **Location:** `expo-location` is installed (`apps/mobile/package.json`). No map package is installed.
- **Menu:** `app/(main)/(menu)/index.tsx` renders `src/features/menu/screens/MenuScreen.tsx`, where the card would go.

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

**Recommendation (not decided):** B, if the Apple check below shows Apple's list is much fuller than OpenStreetMap's around Rehab; otherwise A, which is one source, the same list on both platforms, no bill and no new device hosts beyond the map tiles. D only if the developer accepts a monthly bill once the app grows.

## Open decisions (developer)

1. Run the Apple check on a Mac (below) and compare with the OpenStreetMap numbers above.
2. Choose the option (A–D) and the map on each platform.
3. Card content: nearest mosque name and distance, count within what radius (1.5 km?), qibla line on or off, satellite or street map by default.
4. Tapping a mosque: open it in the phone's maps app for directions (Apple Maps / Google Maps), or show a sheet.
5. Offline and no-permission states (reuse `QiblaNoLocation`'s pattern).

## Apple check (to run on a Mac)

`docs/plans/mosque-map/apple-mosques.swift` searches Apple Maps around a point with MapKit's on-device search (no key, no location permission: it is given a region) and prints how many distinct places it finds within 3 km and 1.5 km, with names and distances.

```bash
swift docs/plans/mosque-map/apple-mosques.swift                 # Rehab (30.0585, 31.4920)
swift docs/plans/mosque-map/apple-mosques.swift 30.06 31.49     # another point
```

Needs Xcode or its command-line tools. Each query returns at most about 25 items, so four wordings are merged.

## Steps once decided

- [ ] 1. ADR: source per platform, new hosts, native module, attribution (Apple legal link or «© OpenStreetMap contributors»), privacy labels on both stores.
- [ ] 2. Frames: the Menu card and the full-screen map, compact and expanded, light and dark, RTL and LTR, «(بانتظار الموافقة)» until approved (ADR 0087).
- [ ] 3. Data: per option, the Apple search module (iOS), the Places client with a hard quota, or an API endpoint serving OSM mosques near a point (cached extract, OpenAPI and app types in the same change).
- [ ] 4. App: the card and the map screen from approved frames, location permission flow, offline state, tests per the frontend rule.
- [ ] 5. Store build for both apps (native map package and module); not shippable as an OTA.
