import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ContentColumn } from '@/core/layout';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { useTheme } from '@/core/theme';
import { ReadingCard, Screen, SceneBand } from '@/shared/ui';
import { AzkarReaderTopBar } from '@/features/azkar/components/AzkarReaderTopBar';

import type { DuaPager } from '../data/category-pager';

import { DuaPagerControls } from './DuaPagerControls';

/**
 * The page every dua reader draws (frames «DuaDetailV2», «DuaQuranDetailV2» and «DuaHadithDetailV2», ADR 0149 part 5): the
 * scenery band, the header with the position and the bar, then the reading card with its actions. The cards in `below`
 * follow the card (meaning, benefits), and the card fills the page when nothing follows it. Below the
 * scroll region come the `status` nodes (the player, the offline pill, an error), the text size control when open, and
 * the pinned pager. Without `children` the page draws the header alone, as a missing dua does.
 */
export function DuaReaderPage({
  title,
  progressText,
  fraction,
  onClose,
  children,
  actions,
  below,
  status,
  textSize = null,
  pager,
  testID = 'dua-reader-page',
}: {
  title: string;
  progressText: string;
  fraction: number;
  onClose: () => void;
  /** The text of the reading card. Omit it for a missing dua: the page then has no card. */
  children?: ReactNode;
  /** The reading card's action row. */
  actions?: ReactNode;
  /** Cards after the reading card, in reading order. */
  below?: ReactNode;
  /** Player, mini player, offline pill and error notices, above the pager. */
  status?: ReactNode;
  /** The text size control, when it is open. */
  textSize?: ReactNode;
  /** The pinned pager; without one the page clears the home indicator itself. */
  pager?: DuaPager;
  testID?: string;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const hasCard = children !== undefined;

  return (
    <Screen testID={testID}>
      <SceneBand />
      <ContentColumn gutter={theme.size.gutterHome}>
        <View style={{ flex: 1, paddingBottom: pager === undefined ? insets.bottom : 0 }}>
          <AzkarReaderTopBar fraction={fraction} onClose={onClose} progressText={progressText} title={title} />
          {hasCard ? (
            <ScrollView
              {...HIDDEN_SCROLL_INDICATORS}
              contentContainerStyle={{ flexGrow: 1, gap: 12, paddingBottom: theme.space[3], paddingTop: theme.space[4] }}
              style={{ flex: 1 }}
              testID="dua-scroll-region"
            >
              <ReadingCard actions={actions} fill={below === undefined || below === null}>
                {children}
              </ReadingCard>
              {below}
            </ScrollView>
          ) : null}
          {status === undefined || status === null ? null : <View style={{ gap: theme.space[3] }}>{status}</View>}
          {textSize}
          {pager === undefined ? null : <DuaPagerControls pager={pager} />}
        </View>
      </ContentColumn>
    </Screen>
  );
}
