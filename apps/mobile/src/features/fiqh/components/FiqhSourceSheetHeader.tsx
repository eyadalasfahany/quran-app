// The title row of the source sheet: «إعادة الضبط» at the start, the title, and «تم» at the end (frame FiqhSourceFilter).
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Button, UiText } from '@/shared/ui';

export function FiqhSourceSheetHeader({
  title,
  resetLabel,
  doneLabel,
  resetDisabled = false,
  onReset,
  onDone,
  testID = 'fiqh-source-sheet-header',
}: {
  title: string;
  resetLabel: string;
  doneLabel: string;
  /** Nothing to reset when every source is already chosen. */
  resetDisabled?: boolean;
  onReset: () => void;
  onDone: () => void;
  testID?: string;
}) {
  const theme = useTheme();

  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2], justifyContent: 'space-between' }} testID={testID}>
      <Button accessibilityLabel={resetLabel} disabled={resetDisabled} label={resetLabel} onPress={onReset} size="small" testID={`${testID}-reset`} variant="ghost" />
      {/* The sheet title is Amiri 22 as in SheetHeader (ADR 0116) */}
      <UiText accessibilityRole="header" style={{ flexShrink: 1, fontSize: 22, lineHeight: 28 }} variant="displaySm">
        {title}
      </UiText>
      <Button accessibilityLabel={doneLabel} label={doneLabel} onPress={onDone} size="small" testID={`${testID}-done`} variant="ghost" />
    </View>
  );
}
