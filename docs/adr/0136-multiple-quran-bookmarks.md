# 0136 — Many Quran bookmarks, each removable from «مصحفي»

Date: 2026-12-22 · Status: accepted (developer, 22 Dec 2026) · Supersedes ADR 0028 decision 1 · Amends ADR 0070 decision 3 and spec §12

## Context

ADR 0028 kept one Quran bookmark, so khatma progress could read one ayah. Tapping bookmark on another ayah replaced the first. The developer now wants to keep many bookmarks and to remove each one from «مصحفي» (#MyQuran). Highlights and notes were already lists, and the schema already allowed many live bookmarks: the unique rule is per live row (`user_id`, `kind`, `verse_id`, spec §5), not per user.

## Decision

1. **Many bookmarks (supersedes ADR 0028 decision 1).** Tapping bookmark on an ayah adds that ayah to the bookmarks and leaves the others live. Tapping bookmark on a bookmarked ayah removes only that one. Each change writes its own outbox row, as before. «مصحفي» lists every live bookmark, newest first.
2. **Remove from the list.** Each row in «مصحفي» has its own remove button, labelled with the ayah it removes (for example «إزالة العلامة: البقرة · الآية ٢٥٥»). Removing one keeps the rest. Tapping the row opens the reader there.
3. **Every saved ayah shows the green wash (amends ADR 0070 decision 3).** Each bookmarked ayah shows the display-only green wash in every reading mode, unless it has its own colour. An ayah's own colour still wins (ADR 0073). The wash is not stored as a highlight.
4. **Unchanged.** ADR 0028 decisions 2 and 3 stand: listening owns continue reading, and opening a surah shows that surah. Khatma progress does not read the bookmark list; the khatma marker is its own (ADR 0028's sentence that khatma progress follows the bookmark is part of the superseded decision 1, and the code already reads no bookmark for it).

## Consequences

- A bookmark is no longer a place. Anything that assumed one bookmark (the first row, a single «علامتك» line, a `[0]` lookup) must read the list. Checked: the My Quran screen, the reader wash, and the ayah options.
- The reader's per-render work stays small: the saved ayahs are read from the live bookmark rows and the wash map is rebuilt only when those rows change. When nothing changes the same map is returned.
- Many saved ayahs can make the reader look busier, since each one is washed green. This is the accepted trade-off of decision 3.
- The rewards rule for bookmarks (a presence rule on the bookmark count) needs no change; it was already a count of live rows.
- No schema change and no sync change: the outbox and the server rule per live row already cover many bookmarks.
