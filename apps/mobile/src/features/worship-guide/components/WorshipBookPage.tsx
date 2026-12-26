import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Button, UiText } from '@/shared/ui';

import { useBookPage } from '../hooks/useBookPage';

import { ZoomablePage } from './ZoomablePage';

/**
 * One page of a booklet published as pictures (ADR 0158): a spinner while it downloads, the page itself when it is on the
 * device (it zooms, see ZoomablePage), or «تظهر الصفحة عند الاتصال بالإنترنت» with a retry button when it cannot be had.
 * `active` is the page on screen: a page that is not shown goes back to fitted when it is left.
 */
export function WorshipBookPage({
  bookId,
  page,
  total,
  width,
  height,
  active,
  onZoomChange,
  testID = 'worship-book-page',
}: {
  bookId: string;
  page: number;
  total: number;
  width: number;
  height: number;
  active: boolean;
  onZoomChange: (zoomed: boolean) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const { state, retry } = useBookPage(bookId, page);
  const label = t('worshipGuide.books.pageLabel', { current: formatNumber(page, locale), total: formatNumber(total, locale) });

  if (state.status === 'ready') {
    return (
      <ZoomablePage
        height={height}
        label={label}
        onZoomChange={onZoomChange}
        resetKey={active ? page : `${page}-away`}
        testID={`${testID}-zoomable`}
        uri={state.uri}
        width={width}
      />
    );
  }

  return (
    // Loading is one labelled image; offline keeps its text and retry button reachable on their own.
    <View
      accessibilityLabel={state.status === 'loading' ? label : undefined}
      accessibilityRole={state.status === 'loading' ? 'image' : undefined}
      accessible={state.status === 'loading'}
      style={{ alignItems: 'center', gap: theme.space[4], height, justifyContent: 'center', paddingHorizontal: theme.space[6], width }}
      testID={testID}
    >
      {state.status === 'loading' ? (
        <ActivityIndicator color={theme.colors.brand} testID={`${testID}-loading`} />
      ) : (
        <>
          <UiText align="center" tone="muted" testID={`${testID}-offline`} variant="subhead">
            {t('worshipGuide.books.pageOffline')}
          </UiText>
          <View style={{ alignSelf: 'center' }}>
            <Button label={t('worshipGuide.books.retry')} onPress={retry} testID={`${testID}-retry`} variant="secondary" />
          </View>
        </>
      )}
    </View>
  );
}
