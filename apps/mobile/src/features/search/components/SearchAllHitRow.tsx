import type { Href } from 'expo-router';

import { useLocale } from '@/core/i18n';
import { readHref } from '@/core/navigation/read-href';
import { spokenComma } from '@/shared/ui';

import type { SearchAllHit } from '../all/searchAll';

import { PlaceResultsCard } from './PlaceResultsCard';
import { SearchAllHighlight } from './SearchAllHighlight';
import { SearchAllQuranRow } from './SearchAllQuranRow';
import { SearchAllRow } from './SearchAllRow';
import { SurahResultRow } from './SurahResultRow';

/**
 * One row of a «الكل» section, by its kind (ADR 0159 §6): a surah or a place card (the Quran rows that already exist), a verse
 * window, or a text row. `onOpen` gets the route the row opens. Composition only.
 */
export function SearchAllHitRow({ hit, onOpen }: { hit: SearchAllHit; onOpen: (href: Href) => void }) {
  const locale = useLocale();
  switch (hit.kind) {
    case 'surah':
      return (
        <SurahResultRow
          chapter={hit.chapter}
          onPress={() => onOpen(readHref(`${hit.chapter.id}:1`))}
          testID={`search-all-${hit.key}`}
        />
      );
    case 'places':
      return <PlaceResultsCard onPress={(place) => onOpen(readHref(place.verse.verseKey))} places={hit.places} />;
    case 'verse':
      return (
        <SearchAllQuranRow
          ayah={hit.verse.verseNumber}
          chapter={hit.chapter}
          highlightedPositions={hit.highlightedPositions}
          onPress={() => onOpen(readHref(hit.verse.verseKey))}
          testID={`search-all-${hit.key}`}
          words={hit.words}
        />
      );
    case 'text':
      return (
        <SearchAllRow
          accessibilityLabel={[hit.caption, hit.snippet.text].filter((part) => part !== undefined && part.length > 0).join(spokenComma(locale))}
          caption={hit.caption}
          onPress={() => onOpen(hit.href)}
          testID={`search-all-${hit.key}`}
        >
          <SearchAllHighlight arabic={hit.arabic} numberOfLines={2} snippet={hit.snippet} testID={`search-all-${hit.key}-text`} />
        </SearchAllRow>
      );
  }
}
