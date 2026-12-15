// The source sheet of frame FiqhSourceFilter (ADR 0114), opened from the sources chip. It edits a draft of the sources a
// question searches, and saves it once when the sheet has slid away: «تم», a tap on the scrim, a drag or Back all end it.
import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, View } from 'react-native';

import { MODAL_ORIENTATIONS } from '@/core/layout/modal-orientations';
import { useTheme } from '@/core/theme';
import { SheetHost } from '@/features/reader/components/SheetHost';
import { useContrastColors } from '@/shared/ui';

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
    <Modal animationType="none" onRequestClose={finish} supportedOrientations={MODAL_ORIENTATIONS} transparent visible>
      <SheetHost onClosed={finish} testID={testID}>
        <SheetCard>
          <FiqhSourceSheetBody draft={draft} list={list} onChange={change} onFinish={finish} testID={`${testID}-body`} />
        </SheetCard>
      </SheetHost>
    </Modal>
  );
}

/** The card the sheet's content sits in: the grabber, then the content filling the rest (as the citation sheet). */
function SheetCard({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  return (
    <View
      accessibilityLabel={t('fiqh.sources.sheet.title')}
      accessibilityViewIsModal
      role="dialog"
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.cardStroke,
        borderTopLeftRadius: theme.radius.xl,
        borderTopRightRadius: theme.radius.xl,
        boxShadow: theme.shadows.glass,
        flex: 1,
        overflow: 'hidden',
      }}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          alignSelf: 'center',
          backgroundColor: theme.colors.lineStrong,
          borderRadius: theme.size.grabberRadius,
          height: theme.size.grabberHeight,
          marginTop: theme.space[1] + theme.space[1] / 2,
          width: theme.size.grabberWidthCompact,
        }}
      />
      {children}
    </View>
  );
}
