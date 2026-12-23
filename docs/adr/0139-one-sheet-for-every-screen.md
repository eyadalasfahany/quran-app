# ADR 0139: Every sheet opens at half and drags to full

Date: 22 Dec 2026 · Status: accepted (developer) · Extends: ADR 0013, 0020, 0036

## Context

The Mushaf's sheets open at half the window and drag up to the whole screen. Other parts of the app had their own bottom
sheets: fixed heights, no drag, and different corners and grabbers. The developer asked for all of them to work like the
Mushaf's.

## Decision

1. **One component, `ModalSheet`** (`features/reader/components/ModalSheet.tsx`): the reader's `SheetHost` in a transparent
   modal, with one card and grabber. Every sheet opened from a screen uses it. A sheet that is a route keeps `SheetHost`.
2. **Half, then full.** It opens at 50% and drags up to full. The sheets opened from «لوحتي» (badges, khatma, quiz) pass
   `openRatio` and open at 60%, because half cut off their end (developer, 23 Dec 2026). A short window (a landscape phone) opens at full.
3. **The header and the action buttons stay in view** at both heights; the content scrolls between them at full.
4. **Closing always slides**, from a drag, the scrim, Android back or the sheet's own buttons. A choice that also closes
   the sheet runs once it has left.
5. **The keyboard lifts the sheet to full.** So does opening a long list (the khatma range).
6. **The player** is itself a native modal, and iOS won't present a second one from it. Its sheets use the same
   `SheetSurface`, without the modal, in the player's overlay.
7. **Open at full by exception:** reader settings, the tajweed legend and Seerah's key and event (long content, decided
   earlier), and the badge sheet in a window under 710 pt high, where that can't hold the medal.
8. **Not sheets:** centred confirmation dialogs, «What's new», the tab intro's centred card on an iPad, and menus.
9. **iPad.** A sheet is a centred card, 560 pt wide at most. The badges, streak and Discover screens keep to the 720 pt
   reading column, and the dashboard uses two columns only when the window is at least 720 pt wide. (The dashboard part is replaced by ADR 0140 §11: one column.)

## Consequences

- This replaces the bottom-sheet drawings for the location, iqamah, khatma, misbaha, widget, player, rewards intro and
  badge sheets where they show another height. Their content is unchanged.
- An in-screen sheet doesn't ask the router for focus, so it also works at the app's root (rewards).
- The gesture feel hasn't been checked on a phone or an iPad.
