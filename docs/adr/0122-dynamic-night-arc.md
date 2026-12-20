# 0122 — The night arc follows the moon, as the day arc follows the sun

Date: 17 Dec 2026 · Status: accepted (developer, 17 Dec 2026) · Amends ADR 0116 (Redesign v2), the home hero in frame «HomeV2».

## Context

The home hero draws an arc from sunrise to Maghrib by day and from Maghrib to Fajr by night. By day the sky art is the bare arc (`sky-asr-bare.svg`). The code draws the sun (`HomeSunOrb`, with its idle glow from `useHomeSunIdle`) and the elapsed stroke up to «now» (`daySkyXml`), so the line always meets the sun.

The night art (`sky-night.svg`) is one fixed moment from the frame. It has a moon glow and ring at the top of the arc, a bright stroke from the Maghrib end to the top, and a dotted line broken around that moon. The art is also taller (viewBox height 181.955, baseline at 155.955 instead of 150.386). It was drawn in the day box and its points were placed with the day maths. The result:

- the moon, the end dots and the Isha mark sat off the line;
- the glow and the bright stroke never moved;
- a moon near Maghrib covered the Isha mark.

## Decision

1. **The night arc is drawn to the real time, as the day arc is.** `nightSkyXml` (`home/components/sun-path.ts`) removes the art's fixed moon glow (Vector_29), ring (Vector_33), bright stroke (Vector_31) and broken dotted line (Vector_30). It draws one whole dotted arc, plus the elapsed stroke from the Maghrib end to «now». That stroke uses the art's own colours (`#C9D6E2` to `#EEF3F8`). Day and night share one function for the stroke.
2. **One arc for day and night.** The night art is drawn at its own height and shifted so that its baseline and top meet the day arc (`NIGHT_ART`). `sunArcPoint` then places the moon, the dots and the prayer marks on the line in both phases.
3. **The moon is drawn like the sun.** `HomeMoonOrb` is the sun orb's night twin: a soft glow (from Vector_29), a faint ring (from Vector_33) and the crescent (`moon-hero.svg`). It has the same layers and the same idle motion from `useHomeSunIdle`, and Reduce Motion keeps it still. The art lives in `home-v2-art.ts` as `moonGlow` and `moonRing`, the way `sunGlow` and `sunRing` do. The ring is drawn at .18 / .55, so at the pulse's peak it matches the frame.
4. **A next-prayer mark the orb would cover is left out.** The ring and name of the next prayer (Isha at night; Dhuhr or Asr by day) are not drawn while they overlap the orb. The Dhuhr label at noon stays, as in the frame.
5. **The «الآن» pill takes the width of its text**, so a long time is never clipped. It sits centred under the orb, as in the frame. Near the arc's ends, where that would cover the end labels, it sits centred above the orb, in open sky. Beside the orb it would run into the mosque. It is drawn in its own layer above the mosque, with the sky's parallax, so the mosque never covers it. A next-prayer mark that the pill would cover is left out, as one under the orb is (item 4).

## Consequences

- At night the hero differs from the static `sky-night.svg` frame on purpose: the frame shows one moment (moon at the top), and the app shows the current one. A reviewer compares the night hero with the frame only for colours and layers, not for the moon's place.
- The night art's fixed pieces are removed by their ids. If the art is regenerated with other ids, the `nightSkyXml` tests in `sun-path.test.ts` fail, and the ids need updating.
- The Isha name is missing for the few minutes when the moon sits on it.
