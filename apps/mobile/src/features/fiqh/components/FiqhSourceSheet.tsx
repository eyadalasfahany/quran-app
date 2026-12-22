// The source sheet of frame FiqhSourceFilter (ADR 0114), opened from the sources chip. It edits a draft of the sources a
// question searches, and saves it once when the sheet has slid away: «تم», a tap on the scrim, a drag or Back all end it.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ModalSheet } from '@/features/reader/components/ModalSheet';

import type { FiqhSourceList, FiqhSourceSelection } from '../api/fiqh-api';
import { draftOf, selectionOf, type SourceDraft } from '../utils/sourceSelection';

import { FiqhSourceSheetBody } from './FiqhSourceSheetBody';

export function FiqhSourceSheet({
  sources,
  list,
  onDone,
  testID = 'fiqh-source-sheet',
}: {
  /** The saved selection when the sheet opens; null means every source. */
  sources: FiqhSourceSelection | null;
  /** The source list from GET /fiqh/sources, or null when it could not be read. */
  list: FiqhSourceList | null;
  /** Runs once, after the sheet has closed, with the selection to save (null for every source). */
  onDone: (sources: FiqhSourceSelection | null) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<SourceDraft>(() => draftOf(sources));
  // The latest draft, read when the sheet closes (the close runs after the last change).
  const draftRef = useRef(draft);
  const savedRef = useRef(false);

  const change = (next: SourceDraft) => {
    draftRef.current = next;
    setDraft(next);
  };

  const finish = () => {
    if (!savedRef.current) {
      savedRef.current = true;
      onDone(selectionOf(draftRef.current));
    }
  };

  return (
    <ModalSheet label={t('fiqh.sources.sheet.title')} onClose={finish} scroll={false} testID={testID} visible>
      <FiqhSourceSheetBody draft={draft} list={list} onChange={change} onFinish={finish} testID={`${testID}-body`} />
    </ModalSheet>
  );
}
