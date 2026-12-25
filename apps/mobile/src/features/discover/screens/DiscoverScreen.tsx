import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { CONTENT_COLUMN_MAX_WIDTH } from '@/core/layout/ContentColumn';
import { goBackOr, MENU_TAB } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { BackButton, ScreenHeader, Screen, type V2Tone } from '@/shared/ui';

import { DiscoverGroup } from '../components/DiscoverGroup';
import { DiscoverRow } from '../components/DiscoverRow';
import { DiscoverSummaryCard } from '../components/DiscoverSummaryCard';
import { DiscoverWidgetSheet } from '../components/DiscoverWidgetSheet';
import { useDiscoverProgress, useDiscoverState } from '../hooks/useDiscover';
import { startTourAt } from '../open';
import type { DiscoverRowState } from '../progress';
import { DISCOVER_GROUPS, type DiscoverGroup as DiscoverGroupId } from '../registry';
import { markDiscovered, skipTourStep } from '../store';

// The group's tone (screens/frames/redesign-v2/DiscoverV2): the Quran groups green, worship gold, the app neutral.
const GROUP_TONE: Record<DiscoverGroupId, V2Tone> = {
  reading: 'green',
  mine: 'green',
  listen: 'green',
  worship: 'gold',
  app: 'neutral',
};

/**
 * The full checklist (screens/, #DiscoverScreen; ADR 0053; Redesign v2 frame DiscoverV2). A gold summary, then five
 * groups of rows; a row starts the guided tour at that step, and a row ticks when its step is done. The tour's widget
 * step opens the widget sheet here: reading it completes the step, closing it skips. `openSheet` opens the sheet on arrival.
 */
export function DiscoverScreen({ openSheet = false }: { openSheet?: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const progress = useDiscoverProgress();
  const { tourStep } = useDiscoverState();
  const [sheetOpen, setSheetOpen] = useState(openSheet);
  // The tour's widget step shows the sheet for as long as the tour is on it.
  const onWidgetStep = tourStep === 'app.widget';

  const onOpenRow = (row: DiscoverRowState) => {
    startTourAt(row.entry);
  };

  return (
    <Screen testID="screen-discover">
      <ScrollView
        contentContainerStyle={{ alignSelf: 'center', maxWidth: CONTENT_COLUMN_MAX_WIDTH, width: '100%', gap: theme.space[5], padding: theme.space[4] }}
        scrollsToTop={false}
        showsVerticalScrollIndicator={false}
        testID="discover-scroll"
      >
        <View style={{ alignItems: 'flex-start', flexDirection: 'row', gap: theme.space[3] }}>
          <BackButton onPress={() => goBackOr(MENU_TAB)} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <ScreenHeader title={t('discover.title')} />
          </View>
        </View>
        <DiscoverSummaryCard done={progress.doneCount} total={progress.total} />
        {DISCOVER_GROUPS.map((group) => {
          const rows = progress.rows.filter((row) => row.entry.group === group);
          if (rows.length === 0) {
            return null;
          }
          return (
            <DiscoverGroup key={group} testID={`discover-group-${group}`} title={t(`discover.groups.${group}`)} tone={GROUP_TONE[group]}>
              {rows.map((row) => (
                <DiscoverRow
                  done={row.done}
                  isNew={row.isNew}
                  key={row.entry.id}
                  onPress={() => onOpenRow(row)}
                  testID={`discover-row-${row.entry.id}`}
                  title={t(row.entry.titleKey)}
                />
              ))}
            </DiscoverGroup>
          );
        })}
      </ScrollView>
      <DiscoverWidgetSheet
        onClose={() => {
          setSheetOpen(false);
          if (onWidgetStep) {
            skipTourStep();
          }
        }}
        onRead={() => {
          markDiscovered('app.widget');
          setSheetOpen(false);
        }}
        visible={sheetOpen || onWidgetStep}
      />
    </Screen>
  );
}
