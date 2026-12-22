import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { ContentColumn } from '@/core/layout';
import { CONTENT_COLUMN_MAX_WIDTH } from '@/core/layout/ContentColumn';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { useTheme } from '@/core/theme';
import { BackButton, ScreenHeader } from '@/shared/ui';

import type { SeerahSection } from '../data';
import { ageRangeText } from '../format';
import { groupEventsBySection } from '../logic';
import { OTHER_PLACE_ID, type SeerahEvent } from '../types';

import { EventListCard, type EventListItem } from './EventListCard';
import { ListSectionHeader } from './ListSectionHeader';
import { ListToggle } from './ListToggle';

/**
 * «عرض كقائمة» (frames SeerahList, SeerahListDark, SeerahListEnglish): every event in the book's order, under the book's
 * own headings, so it reads like the book (developer, 29 Nov 2026). A row names the place and the age only when the book
 * gives them. Book headings and place names stay Arabic. It is also the screen-reader alternative to the map, and each row
 * opens the same event page.
 */
export function SeerahListView({
  events,
  sections,
  placeName,
  onOpen,
  onBack,
  onToggleView,
  testID = 'seerah-list',
}: {
  events: readonly SeerahEvent[];
  sections: readonly SeerahSection[];
  placeName: (placeId: string) => string;
  onOpen: (id: string) => void;
  onBack: () => void;
  onToggleView: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useScreenInsets();
  const runs = useMemo(() => groupEventsBySection(events), [events]);
  const headings = useMemo(() => new Map(sections.map((section) => [section.id, section.titleAr])), [sections]);

  const row = (event: SeerahEvent): EventListItem => {
    const place = event.placeId === OTHER_PLACE_ID ? '' : placeName(event.placeId);
    const age = event.ageFrom === null ? '' : ageRangeText(t, event.ageFrom, event.ageTo ?? event.ageFrom);
    const subtitle = [place, age].filter(Boolean).join(' · ');
    return { id: event.id, subtitle: subtitle || undefined, title: event.titleAr };
  };

  return (
    <View style={{ flex: 1 }} testID={testID}>
      <View
        style={{ backgroundColor: theme.colors.surface, paddingBottom: theme.space[2], paddingTop: insets.top, zIndex: 1 }}
        testID={`${testID}-header`}
      >
        <View style={{ alignSelf: 'center', maxWidth: CONTENT_COLUMN_MAX_WIDTH, paddingHorizontal: theme.space[4], width: '100%' }}>
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2], paddingTop: theme.space[2] }}>
            <BackButton onPress={onBack} testID={`${testID}-back`} />
            <View style={{ flex: 1 }}>
              <ScreenHeader title={t('seerah.title')} />
            </View>
            <ListToggle onToggle={onToggleView} testID={`${testID}-toggle`} view="list" />
          </View>
        </View>
      </View>
      <ScrollView {...HIDDEN_SCROLL_INDICATORS} contentContainerStyle={{ paddingBottom: theme.space[8] }} style={{ flex: 1 }} testID={`${testID}-scroll`}>
        <ContentColumn gutter={theme.space[4]}>
          <View style={{ gap: theme.space[3], paddingTop: theme.space[3] }}>
            {runs.map((run) => {
              const first = run.events[0]?.id ?? run.sectionId;
              const heading = headings.get(run.sectionId);
              return (
                <View key={first} style={{ gap: theme.space[2] }} testID={`${testID}-section-${first}`}>
                  {heading ? <ListSectionHeader testID={`${testID}-heading-${first}`} title={heading} /> : null}
                  <EventListCard onRowPress={onOpen} rows={run.events.map(row)} testID={`${testID}-rows-${first}`} />
                </View>
              );
            })}
          </View>
        </ContentColumn>
      </ScrollView>
    </View>
  );
}
