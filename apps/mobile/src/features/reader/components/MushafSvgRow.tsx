import { useCallback, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';

/** The part of the page loader a row listens to (useMushafPageLoader). */
export type MushafRowSource = {
  subscribe: (page: number, listener: () => void) => () => void;
  revision: (page: number) => number;
  want: () => void;
};

/**
 * One row of the Mushaf list: an opaque `surfacePage` box (so the list's skeleton backdrop shows only where no row is
 * mounted) that repaints when its own page loads, fails or gets its picture, and no other row does. A row not drawn
 * yet asks for its idle load after each paint.
 */
export function MushafSvgRow({
  page,
  source,
  children,
  testID,
}: {
  page: number;
  source: MushafRowSource;
  /** Called on each paint with the page's revision; it reads the loader then. */
  children: (revision: number) => ReactNode;
  testID?: string;
}) {
  const theme = useTheme();
  // Keyed on the page: FlashList recycles a row for another page.
  const subscribe = useCallback((listener: () => void) => source.subscribe(page, listener), [page, source]);
  const getRevision = useCallback(() => source.revision(page), [page, source]);
  const revision = useSyncExternalStore(subscribe, getRevision);
  useEffect(() => {
    source.want();
  });

  // `children` gets the revision so the React Compiler (app.config.ts) memoises its output on it: called with no
  // argument, the compiled row cached `children()` on the function alone and never showed a loaded page.
  return (
    <View style={{ backgroundColor: theme.colors.surfacePage }} testID={testID}>
      {children(revision)}
    </View>
  );
}
