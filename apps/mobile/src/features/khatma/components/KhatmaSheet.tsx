import type { ReactNode } from 'react';

import { ModalSheet, type ModalSheetControls } from '@/features/reader/components/ModalSheet';
import { TALL_SHEET_RATIO } from '@/features/reader/form-sheet';
import { SheetTitle, UiText } from '@/shared/ui';

/** The space between the khatma sheets' blocks (screens/, #KhatmaRangeSheet). */
const GAP = 14;

/**
 * The khatma sheets (screens/, #KhatmaRangeSheet) in the app's sheet (ADR 0139): the title and optional note, the content,
 * and the actions, which stay in view at the bottom.
 */
export function KhatmaSheet({
  title,
  note,
  onClose,
  children,
  actions,
  testID,
}: {
  title: string;
  note?: string;
  onClose: () => void;
  children: ReactNode | ((sheet: ModalSheetControls) => ReactNode);
  actions: ReactNode | ((sheet: ModalSheetControls) => ReactNode);
  testID: string;
}) {
  return (
    <ModalSheet
      openRatio={TALL_SHEET_RATIO}
      footer={actions}
      gap={GAP}
      header={
        <>
          <SheetTitle>{title}</SheetTitle>
          {note === undefined ? null : (
            <UiText tone="muted" variant="subhead">
              {note}
            </UiText>
          )}
        </>
      }
      onClose={onClose}
      surface="surface"
      testID={testID}
      visible
    >
      {children}
    </ModalSheet>
  );
}
