# ADR 0115 — Mushaf page-turn direction (vertical default, optional horizontal paging)

| | |
|---|---|
| **Date** | 2026-12-11 |
| **Status** | **Proposed** · frames `ReaderSettingsPageTurn`, `MushafHorizontal` (بانتظار الموافقة) |
| **Amends** | ADR 0090 (Decided 4 — page movement), ADR 0104 (item 4 — free vertical scroll), spec §12 (reader lists) |
| **Plan** | Approved mushaf page-turn brief (Dec 2026) |

## Context

ADR 0090 Decided 4 locked Mushaf movement to vertical free scroll. Readers asked for an optional book-style horizontal swipe (one page per screen, RTL toward the start edge). Reading and Focus stay vertical-only.

## Decision (proposed)

1. **Mushaf mode only.** Reading and Focus keep the existing vertical `FlashList` of ayahs.
2. **Default `mushafPageTurn: 'vertical'`.** Stored in MMKV with the other reader settings (`settings-model.ts`). Missing or unknown values migrate to vertical; `READER_SETTINGS_VERSION` stays `1`.
3. **Optional horizontal.** When `mushafPageTurn` is `horizontal`, the Madinah page list (`MushafSvgList`, `HafsMushafList`) renders `MushafPager`: React Native's `FlatList` with `horizontal`, `pagingEnabled` and `getItemLayout`, one page per viewport width, holding all 604 pages and opened with `initialScrollIndex`. No new native pager dependency. Vertical keeps `FlashList`. Why not FlashList (developer report and emulator, 11–12 Dec 2026): FlashList v2 ignores a size from `overrideItemLayout` and estimates unmeasured items at 200 px, so a horizontal RTL list opened at a guessed offset, showed blank pages and its skeleton for about a second, and left the incoming page empty mid-swipe; its growing page window also prepended pages without `maintainVisibleContentPosition` (which blanked the list on Android), shifting the visible page and remounting rows. With `getItemLayout` every offset is exact before anything is measured, and FlatList handles RTL itself.
4. **RTL.** In Arabic layout, the next mushaf page is toward the start edge (standard book direction for an Arabic mushaf).
5. **Settings UX.** Two static preview cards (vertical stack vs side-by-side thumbnails). Tapping a card applies it at once; there is no Apply button (developer, 11 Dec 2026; frame `ReaderSettingsPageTurn`).
6. **Zoom unchanged.** Page zoom still re-wraps on the same width; no sideways pan inside a page (ADR 0090 amendment items 9 and 15).
7. **Immersive horizontal view.** Frame `MushafHorizontal`: one full-height page, no next-page peek below, controls hidden (same chrome rules as ADR 0104).

## Consequences

- ADR 0090 Decided 4 is amended: vertical scroll remains the default; horizontal snap is an opt-in setting.
- ADR 0104 item 4 still describes the default vertical spread scroll; horizontal paging is a separate layout branch.
- Windowing (`onStartReached` / `onEndReached`), anchor scroll and audio follow must work in both axes where applicable.
- Discover copy may mention horizontal turning once the frames are approved.