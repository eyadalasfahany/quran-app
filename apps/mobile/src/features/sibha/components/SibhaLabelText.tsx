import { Text } from 'react-native';

import { displayFontFamilies, useTheme } from '@/core/theme';

/**
 * The label as it shows above the counter (screens/, #Sibha, SibhaV2LabelSheet): one centred line in Amiri Bold, 30 pt
 * on a 56 pt line. It is a header for screen readers, and it never wraps: a long label is cut at the end of the line.
 */
export function SibhaLabelText({ label, testID = 'sibha-label-text' }: { label: string; testID?: string }) {
  const theme = useTheme();

  return (
    <Text
      accessibilityRole="header"
      numberOfLines={1}
      style={{
        color: theme.colors.ink,
        fontFamily: displayFontFamilies[700],
        fontSize: 30,
        lineHeight: 56,
        textAlign: 'center',
      }}
      testID={testID}
    >
      {label}
    </Text>
  );
}
