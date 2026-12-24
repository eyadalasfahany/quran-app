import { useDeferredValue, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/core/theme';
import { ModalSheet } from '@/features/reader/components/ModalSheet';
import { SheetScrollView } from '@/features/reader/components/SheetScrollView';
import { chapterDisplayName, type ChapterRecord } from '@/features/reader/data/chapters';
import { useLocale } from '@/core/i18n';
import { BackButton, SearchField, SheetTitle, UiText } from '@/shared/ui';

import { filterChapters } from '../data/index-filter';
import { AyahNumberGrid } from './AyahNumberGrid';
import { SurahCard } from './SurahCard';

/** The cards drawn with the sheet's first frame; the rest follow, so the sheet opens without waiting for all 114. */
const FIRST_CARDS = 12;

/**
 * «انتقل إلى آية» (frames «IndexV2JumpSurah» and «IndexV2JumpAyah»): the index's own surah cards with a search, then the
 * chosen surah's ayah numbers. Tapping a number closes the sheet and opens that ayah. It opens at full height, since both
 * steps scroll.
 */
export function AyahJumpSheet({
  chapters,
  onPick,
  onClose,
  testID = 'ayah-jump',
}: {
  chapters: readonly ChapterRecord[];
  onPick: (verseKey: string) => void;
  onClose: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [chapter, setChapter] = useState<ChapterRecord | null>(null);
  const [query, setQuery] = useState('');
  const mounted = useDeferredValue(chapters, chapters.slice(0, FIRST_CARDS));
  const surahs = filterChapters(query === '' ? mounted : chapters, query);

  return (
    <ModalSheet
      header={
        <>
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }}>
            {chapter === null ? null : <BackButton onPress={() => setChapter(null)} testID={`${testID}-back`} />}
            <View style={{ flex: 1 }}>
              <SheetTitle>{chapter === null ? t('library.jump.title') : chapterDisplayName(chapter, locale)}</SheetTitle>
              <UiText tone="muted" variant="caption">
                {t(chapter === null ? 'library.jump.chooseSurah' : 'library.jump.chooseAyah')}
              </UiText>
            </View>
          </View>
          {chapter === null ? (
            <SearchField
              onChangeText={setQuery}
              onSubmit={() => undefined}
              placeholder={t('library.jump.searchPlaceholder')}
              testID={`${testID}-search`}
              value={query}
            />
          ) : null}
        </>
      }
      initialDetent="full"
      label={t('library.jump.title')}
      onClose={onClose}
      scroll={false}
      surface="surface"
      testID={testID}
      visible
    >
      {({ closeThen }) => (
        // Keyed by step, so the ayahs start at the top however far the surahs were scrolled.
        <SheetScrollView
          contentContainerStyle={{ gap: 10, paddingBottom: insets.bottom + theme.space[4], paddingHorizontal: theme.space[5] }}
          key={chapter?.id ?? 'surahs'}
          style={{ flex: 1 }}
          testID={`${testID}-body`}
        >
          {chapter !== null ? (
            <AyahNumberGrid
              count={chapter.versesCount}
              onPick={(ayah) => closeThen(() => onPick(`${chapter.id}:${ayah}`))}
              testID={`${testID}-ayah`}
            />
          ) : surahs.length === 0 ? (
            <UiText align="center" tone="muted" variant="subhead">
              {t('library.index.noResults')}
            </UiText>
          ) : (
            surahs.map((item) => (
              <SurahCard chapter={item} key={item.id} onPress={() => setChapter(item)} testID={`${testID}-surah-${item.id}`} />
            ))
          )}
        </SheetScrollView>
      )}
    </ModalSheet>
  );
}
