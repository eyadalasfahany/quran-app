import { useMemo, type ComponentProps } from 'react';

import { toLocalDateString, useActivePlanLogs, useActivePlans } from '@/features/khatma/data';
import { markCandidates, markerVerseIds } from '@/features/khatma/mark-target';
import { useBookmarks, useHighlights, useNotes } from '@/features/library/data';

import { useKhatmaOrigin } from '../khatma-origin';
import { AyahActionsPanel } from './AyahActionsPanel';

type LiveProps = Omit<
  ComponentProps<typeof AyahActionsPanel>,
  'bookmarked' | 'highlight' | 'khatmaOptions' | 'note' | 'openedFromPlanId' | 'store'
>;

// Bookmark, highlight, note and khatma state come from user.db live queries, so a change made elsewhere shows here.
export function LiveAyahActionsPanel(props: LiveProps) {
  const { verseId } = props;
  const verseIds = useMemo(() => [verseId], [verseId]);
  const bookmarks = useBookmarks();
  const highlights = useHighlights(verseIds);
  const notes = useNotes(verseId);

  const bookmarked = bookmarks.data.some((bookmark) => bookmark.kind === 'verse' && bookmark.verseId === verseId);
  const highlight = highlights.data[0]?.color ?? null;
  const note = notes.data[0] ?? null;
  const candidates = markCandidates(useActivePlans().data, verseId, toLocalDateString(new Date()));
  const markers = markerVerseIds(useActivePlanLogs().data);
  const khatmaOptions = candidates.map((plan) => ({ markerVerseId: markers.get(plan.id) ?? null, plan }));
  const openedFromPlanId = useKhatmaOrigin((state) => state.planId);

  return (
    <AyahActionsPanel
      {...props}
      bookmarked={bookmarked}
      highlight={highlight}
      khatmaOptions={khatmaOptions}
      note={note}
      openedFromPlanId={openedFromPlanId}
    />
  );
}
