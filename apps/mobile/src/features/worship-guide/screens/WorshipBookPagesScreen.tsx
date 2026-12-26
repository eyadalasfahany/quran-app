import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import type { Href } from 'expo-router';

import { formatNumber, useLocale } from '@/core/i18n';
import { ContentColumn, CONTENT_COLUMN_MAX_WIDTH } from '@/core/layout';
import { useIsShortWindow } from '@/core/layout/useWindowClass';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { goBackOr } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { MushafPager, type MushafPagerRef } from '@/features/reader/components/MushafPager';
import { PrayerGuideTopBar } from '@/features/prayer-guide/components/PrayerGuideTopBar';
import { Screen, UiText } from '@/shared/ui';

import { WorshipBookPage } from '../components/WorshipBookPage';
import { WorshipBookPdfButton } from '../components/WorshipBookPdfButton';
import type { WorshipBook } from '../data/bookModel';
import { ensureBookPage } from '../data/bookPages';
import { worshipBookTitleKey } from '../data/keys';
import { worshipBookRoute } from '../data/navigation';

// The chrome around the picture: the top bar, and the footer (hint, note and PDF button). A short window has no footer.
const TOP_BAR_ALLOWANCE = 96;
const FOOTER_ALLOWANCE = 180;
const MIN_PICTURE_HEIGHT = 160;
const VIEWABLE = { itemVisiblePercentThreshold: 60 } as const;

/**
 * The page numbers in the order the pager lists them, so page 1 is on the right in both languages. The pager's offsets
 * follow the layout direction: under RTL index 0 is on the right; under LTR the list is reversed so page 1 still is.
 */
export function pagesInOrder(total: number, rtl: boolean): number[] {
  const ascending = Array.from({ length: Math.max(total, 0) }, (_, offset) => offset + 1);
  return rtl ? ascending : ascending.reverse();
}

/**
 * A booklet published as pictures (ADR 0158): one page at a time in the Mushaf pager, page 1 on the right in both
 * languages, since the books are Arabic. A page zooms (see ZoomablePage) and the pager stops scrolling while it is
 * zoomed. Below it: the zoom hint, the note and the PDF pill; in a short window none of them, so the page gets the height. The next two pages are
 * fetched ahead. The current page is a page number, kept across a rotation. Composition only.
 */
export function WorshipBookPagesScreen({ book }: { book: WorshipBook }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const insets = useScreenInsets();
  const { width, height } = useWindowDimensions();
  const short = useIsShortWindow();
  const total = book.pages ?? 0;

  // The page is the frame's width (up to the content column) and what height the window leaves for it.
  const pageWidth = Math.min(width, CONTENT_COLUMN_MAX_WIDTH);
  const footer = short ? 0 : FOOTER_ALLOWANCE;
  const pageHeight = Math.max(MIN_PICTURE_HEIGHT, height - insets.top - insets.bottom - TOP_BAR_ALLOWANCE - footer);

  const [page, setPage] = useState(1);
  const [zoomed, setZoomed] = useState(false);
  const pages = useMemo(() => pagesInOrder(total, I18nManager.isRTL), [total]);
  const initialScrollIndex = Math.max(pages.indexOf(page), 0);

  // Two fingers can drag the pager a little before the pinch takes over, and it then stops between two pages: put it back.
  const pager = useRef<MushafPagerRef>(null);
  const onZoomChange = (next: boolean) => {
    setZoomed(next);
    if (next) {
      void pager.current?.scrollToIndex({ animated: false, index: initialScrollIndex });
    }
  };

  // The next two pages are fetched while this one is read.
  useEffect(() => {
    for (const next of [page + 1, page + 2]) {
      if (next <= total) {
        ensureBookPage(book.id, next).catch(() => undefined);
      }
    }
  }, [book.id, page, total]);

  // Only a single visible page counts: while two share the frame mid-swipe, the current page stays.
  const onViewableItemsChanged = ({ viewableItems }: { viewableItems: { isViewable: boolean; item: number }[] }) => {
    const visible = viewableItems.filter((token) => token.isViewable);
    if (visible.length === 1 && visible[0] !== undefined) {
      setPage(visible[0].item);
    }
  };

  const position = t('worshipGuide.books.position', { current: formatNumber(page, locale), total: formatNumber(total, locale) });
  const back = () => goBackOr(worshipBookRoute(book.id) as Href);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Screen testID={`screen-worship-book-pages-${book.id}`}>
        <ContentColumn gutter={0}>
          <View style={{ flex: 1, paddingTop: theme.space[2] }}>
            <PrayerGuideTopBar
              leading="back"
              onClose={back}
              progressLabel={position}
              testID="worship-book-pages-top-bar"
              title={t(worshipBookTitleKey(book.id))}
            />
            <View style={{ height: pageHeight, marginTop: theme.space[4], width: pageWidth }} testID="worship-book-pages">
              <MushafPager
                data={pages}
                extraData={page}
                initialScrollIndex={initialScrollIndex}
                itemWidth={pageWidth}
                keyExtractor={(item) => String(item)}
                onViewableItemsChanged={onViewableItemsChanged}
                renderItem={({ item }) => (
                  <WorshipBookPage
                    active={item === page}
                    bookId={book.id}
                    height={pageHeight}
                    onZoomChange={onZoomChange}
                    page={item}
                    total={total}
                    width={pageWidth}
                  />
                )}
                ref={pager}
                scrollEnabled={!zoomed}
                testID="worship-book-pages-pager"
                viewabilityConfig={VIEWABLE}
              />
            </View>
            {short ? null : (
            <View style={{ alignItems: 'center', gap: theme.space[3], paddingHorizontal: theme.space[4], paddingTop: theme.space[3] }}>
              <UiText align="center" testID="worship-book-pages-hint" tone="muted" variant="caption">
                  {t('worshipGuide.books.zoomHint')}
                </UiText>
              <UiText align="center" testID="worship-book-pages-note" tone="muted" variant="caption">
                {t('worshipGuide.books.copiedPages')}
              </UiText>
              <WorshipBookPdfButton url={book.pdf} />
            </View>
            )}
            <View style={{ height: insets.bottom }} />
          </View>
        </ContentColumn>
      </Screen>
    </GestureHandlerRootView>
  );
}
