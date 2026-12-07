// Production fiqh tab (ADR 0107), frame FiqhCitationSheet in screens/frames/fiqh.
import { useTranslation } from 'react-i18next';
import { Modal, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { MODAL_ORIENTATIONS } from '@/core/layout/modal-orientations';
import { useTheme } from '@/core/theme';
import { SheetHost } from '@/features/reader/components/SheetHost';
import { SheetScrollView } from '@/features/reader/components/SheetScrollView';
import { useSheet } from '@/features/reader/components/sheet-context';
import { useSheetBottomPadding } from '@/features/seerah/components/SeerahSheet';
import { arabicTextDirection, IconButton, UiText, useContrastColors } from '@/shared/ui';

import type { FiqhQuote } from '../api/fiqh-api';

/** The page as read: «ص ١٢٤» or, across a range, «ص ١٢٤–١٢٦». Null when the quote has no page. */
function pageLabel(quote: FiqhQuote, locale: 'ar' | 'en'): string | null {
  if (quote.page_start === null) {
    return null;
  }
  const start = formatNumber(quote.page_start, locale);
  return quote.page_end !== null && quote.page_end !== quote.page_start
    ? `${start}–${formatNumber(quote.page_end, locale)}`
    : start;
}

/**
 * The passage behind a citation chip (frame FiqhCitationSheet) in the app's sheet (ADR 0013, 0020), like every other
 * sheet (developer, 6 Dec 2026): it opens at half the window, drags up to full, and the passage scrolls inside it; it
 * closes by sliding down, a tap on the scrim, or its 44 pt close button. The book, volume and page stay above the passage.
 */
export function FiqhCitationSheet({
  quote,
  nearest = false,
  onClose,
  testID = 'fiqh-citation-sheet',
}: {
  quote: FiqhQuote | null;
  /** A nearest place's passage (the section had no direct answer): labelled so, never as a cited answer. */
  nearest?: boolean;
  /** Runs once the sheet has slid away. */
  onClose: () => void;
  testID?: string;
}) {
  const theme = useTheme();

  if (quote === null) {
    return null;
  }

  return (
    <Modal animationType="none" onRequestClose={onClose} supportedOrientations={MODAL_ORIENTATIONS} testID={`${testID}-modal`} transparent visible>
      <SheetHost onClosed={onClose} testID={testID}>
        <View
          accessibilityViewIsModal
          role="dialog"
          style={{
            backgroundColor: theme.colors.surfaceRaised,
            borderTopLeftRadius: theme.radius.xl,
            borderTopRightRadius: theme.radius.xl,
            boxShadow: theme.shadows.glass,
            flex: 1,
            overflow: 'hidden',
          }}
          testID={`${testID}-sheet`}
        >
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{
              alignSelf: 'center',
              backgroundColor: theme.colors.lineStrong,
              borderRadius: theme.size.grabberRadius,
              height: theme.size.grabberHeight,
              marginTop: 6,
              width: theme.size.grabberWidthCompact,
            }}
          />
          <CitationContent nearest={nearest} onClose={onClose} quote={quote} testID={testID} />
        </View>
      </SheetHost>
    </Modal>
  );
}

/** The sheet's content. Inside the host, so its close button slides the sheet down instead of cutting it. */
function CitationContent({
  quote,
  nearest,
  onClose,
  testID,
}: {
  quote: FiqhQuote;
  nearest: boolean;
  onClose: () => void;
  testID: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const locale = useLocale();
  const close = useSheet()?.close ?? onClose;
  const bottom = useSheetBottomPadding();
  const page = pageLabel(quote, locale);
  const volumeLine =
    quote.volume !== null && page !== null
      ? t('fiqh.sheet.volumePage', { volume: formatNumber(quote.volume, locale), page })
      : page !== null
        ? t('fiqh.sheet.page', { page })
        : null;

  return (
    <View style={{ flex: 1, gap: theme.space[3], paddingHorizontal: theme.space[5], paddingTop: theme.space[2] }}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3], justifyContent: 'space-between' }}>
        <View style={{ flexShrink: 1, gap: 2 }}>
          <UiText accessibilityRole="header" style={[arabicTextDirection, { fontSize: 22, lineHeight: 30 }]} variant="displaySm" weight={700}>
            {quote.book}
          </UiText>
          {volumeLine !== null ? (
            <UiText style={{ fontSize: 14, lineHeight: 20 }} tone="muted" variant="caption" weight={400}>
              {volumeLine}
            </UiText>
          ) : null}
        </View>
        <IconButton
          icon={{ ios: 'xmark', android: 'close' }}
          label={t('fiqh.sheet.close')}
          onPress={close}
          testID={`${testID}-close`}
          variant="raised"
        />
      </View>
      <UiText tone="goldInk" variant="caption" weight={600}>
        {nearest ? t('fiqh.sheet.nearestLabel') : t('fiqh.sheet.label')}
      </UiText>
      <SheetScrollView contentContainerStyle={{ paddingBottom: bottom }} testID={`${testID}-scroll`}>
        <View
          style={{
            backgroundColor: theme.colors.surfaceRaised,
            borderColor: colors.line,
            borderRadius: theme.radius.tile,
            borderWidth: theme.stroke.hairline,
            padding: theme.space[4],
          }}
        >
          <UiText style={[arabicTextDirection, { fontSize: 18, lineHeight: 32 }]} variant="displaySm" weight={400}>
            {`«${quote.quote}»`}
          </UiText>
        </View>
      </SheetScrollView>
    </View>
  );
}
