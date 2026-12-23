# 0141 — The AI button is visible and labelled; filled tab icons; the tab bar never hides

Date: 2026-12-23 · Status: accepted (developer, 23 Dec 2026) · Amends ADR 0032 (menu icon), ADR 0033 (icons), ADR 0051 (scroll hiding), ADR 0107 and ADR 0116 §3 (the look of the circle)

## Context

The fiqh assistant opens from a grey glass circle with a chat bubble. Nothing on it said that it is an AI assistant, and few people
opened it (developer, 23 Dec 2026). The tab bar also slid away on scroll, which hid the button with it.

## Decision

1. **The AI button** (option A of three drawn): the same 64 pt circle, in solid `brandSurface` with a `goldOnBrandSurface` hairline, gold
   sparkles and the label «اسأل AI» (English "Ask AI"). When its tab is open the ring is 2 pt. The accessible name is «اسأل AI في الفقه».
2. **Tab icons are 22 pt** (they were 24) and the selected tab's icon is filled. Headphones have no filled SF Symbol, so on the iOS rail
   they stay as they are.
3. **The menu icon is a four-square grid.** Three lines have no filled form.
4. **The tab bar never hides on scroll**, and the mini player stays above it. The scroll store and its hooks are removed.
5. **iPhones on iOS 26.1 and later keep Apple's native bar.** It cannot draw a fill or a label on the separate circle, and an SF Symbol's size cannot
   be set there. So the bar takes our own 24 pt images (`assets/images/tabs`, made from Material Symbols by
   `scripts/generate-tab-icons.mjs`), and its circle shows the gold sparkles without the green fill.
   The label is drawn into that circle's image (40 × 36 pt, one per language and light or dark), so it always fits and never scales
   (developer, 23 Dec 2026: the text must not be cropped).

## Consequences

- The circle looks different on iOS 26.1+ and everywhere else. Moving those iPhones to the floating bar would make it the same; the
  developer chose to keep Apple's bar.
- The native bar's images need a look on an iPhone: they could not be checked in a simulator when this was written.
- Frames with the v2 tab bar show the new button and icons.
- Shipped with it (developer, 23 Dec 2026): pop-ups that open by themselves wait until the player or a sheet has gone (`useRouteSettled`),
  because a badge that opened as the player closed froze the app on iOS; a Mushaf page counts as read after 10 seconds, not 5.
