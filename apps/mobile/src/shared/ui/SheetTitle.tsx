import { amiriNaturalLeading } from '@quran/design-tokens';

import { UiText } from './UiText';

const SIZE = 24;
// Amiri needs its natural leading: with a shorter line iOS cuts the tops of the letters.
const LINE = Math.round(SIZE * amiriNaturalLeading);

/** The Amiri title of a bottom sheet that has no header row (screens/, #KhatmaRangeSheet, #SibhaV2LabelSheet). */
export function SheetTitle({ children, testID }: { children: string; testID?: string }) {
  return (
    <UiText accessibilityRole="header" style={{ fontSize: SIZE, lineHeight: LINE }} testID={testID} variant="displaySm">
      {children}
    </UiText>
  );
}
