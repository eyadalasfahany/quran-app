import type { ReactNode } from 'react';
import { useState } from 'react';
import { View } from 'react-native';

import { WIDE_COLUMN_MAX_WIDTH } from '@/core/layout';
import { useTabRailSideInset } from '@/core/layout/TabRailContext';
import { IndexHero } from '@/shared/ui';

// Until the arch block is measured, the frame's text block half height.
const DEFAULT_HALF_HEIGHT = 100;

/**
 * The full-bleed arch of a hadith index page (the index, a collection, a book). It keeps the tab rail clear on the
 * start side and measures the block in the arch, so the block stays in the middle of a tall or large arch (an iPad).
 */
export function HadithIndexHero({
  lastRead,
  onBack,
  title,
  trailing,
  archTop,
  testID = 'hadith-index-hero',
}: {
  lastRead: ReactNode;
  onBack?: () => void;
  title?: string;
  trailing?: ReactNode;
  /** Where the arch's block starts below the top row, from the page's frame. */
  archTop?: number;
  testID?: string;
}) {
  const railSide = useTabRailSideInset();
  const [halfHeight, setHalfHeight] = useState(DEFAULT_HALF_HEIGHT);

  return (
    <IndexHero
      archTop={archTop}
      contentHalfHeight={halfHeight}
      contentInsetStart={railSide}
      lastRead={<View onLayout={(event) => setHalfHeight(event.nativeEvent.layout.height / 2)}>{lastRead}</View>}
      onBack={onBack}
      rowMaxWidth={WIDE_COLUMN_MAX_WIDTH}
      testID={testID}
      title={title}
      trailing={trailing}
    />
  );
}
