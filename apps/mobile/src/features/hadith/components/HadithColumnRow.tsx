import type { ReactNode } from 'react';
import { View } from 'react-native';

import { ContentColumn } from '@/core/layout';
import { useTabRailSideInset } from '@/core/layout/TabRailContext';
import { useTheme } from '@/core/theme';

/**
 * One row of a list whose header is a full-bleed arch hero (frame HadithChapters, HadithListV2): the row sits in the
 * content column, and clears the tab rail on the start side in a short window, as the index does.
 */
export function HadithColumnRow({ children, testID = 'hadith-column-row' }: { children: ReactNode; testID?: string }) {
  const theme = useTheme();
  const railSide = useTabRailSideInset();

  return (
    <View style={{ paddingStart: railSide }} testID={testID}>
      <ContentColumn gutter={theme.size.gutterHome} testID={`${testID}-column`}>
        {children}
      </ContentColumn>
    </View>
  );
}
