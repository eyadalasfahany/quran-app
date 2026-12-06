// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { MODAL_ORIENTATIONS } from '@/core/layout/modal-orientations';
import { formatNumber, useLocale } from '@/core/i18n';
import { useSlideUp, useTheme } from '@/core/theme';
import { arabicTextDirection, IconButton, UiText, useContrastColors } from '@/shared/ui';

import type { FiqhQuote } from '../api/fiqh-api';

const HANDLE_WIDTH = 36;
const HANDLE_HEIGHT = 5;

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
 * The passage behind a citation chip (frame FiqhCitationSheet): a bottom sheet over the dimmed answer, with the book,
 * its volume and page, the cited passage in a quiet box, and a 44 pt close button. A tap on the scrim closes it. The
 * sheet slides up, and only fades under Reduce Motion. It keeps the last quote while it closes, so the content does
 * not vanish before the fade ends.
 */
export function FiqhCitationSheet({
  quote,
  onClose,
  testID = 'fiqh-citation-sheet',
}: {
  quote: FiqhQuote | null;
  onClose: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const locale = useLocale();
  const slide = useSlideUp();
  // The last quote opened, kept for the close. Set during render (the React pattern for state derived from a prop).
  const [last, setLast] = useState<FiqhQuote | null>(quote);
  if (quote !== null && quote !== last) {
    setLast(quote);
  }

  const shown = quote ?? last;
  const page = shown === null ? null : pageLabel(shown, locale);
  const volumeLine =
    shown === null
      ? null
      : shown.volume !== null && page !== null
        ? t('fiqh.sheet.volumePage', { volume: formatNumber(shown.volume, locale), page })
        : page !== null
          ? t('fiqh.sheet.page', { page })
          : null;

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      supportedOrientations={MODAL_ORIENTATIONS}
      testID={`${testID}-modal`}
      transparent
      visible={quote !== null}
    >
      <View style={styles.root} testID={testID}>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.scrim }]} />
        <Pressable accessible={false} onPress={onClose} style={StyleSheet.absoluteFill} testID={`${testID}-scrim`} />
        {shown !== null ? (
          <Animated.View
            accessibilityViewIsModal
            entering={slide.entering}
            role="dialog"
            style={{
              backgroundColor: theme.colors.surfaceRaised,
              borderTopLeftRadius: theme.radius.xl,
              borderTopRightRadius: theme.radius.xl,
              boxShadow: theme.shadows.glass,
              gap: theme.space[3],
              paddingBottom: theme.space[6],
              paddingHorizontal: theme.space[5],
              paddingTop: theme.space[2],
            }}
            testID={`${testID}-sheet`}
          >
            <View
              style={{
                alignSelf: 'center',
                backgroundColor: colors.lineStrong,
                borderRadius: HANDLE_HEIGHT / 2,
                height: HANDLE_HEIGHT,
                width: HANDLE_WIDTH,
              }}
            />
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3], justifyContent: 'space-between' }}>
              <View style={{ flexShrink: 1, gap: 2 }}>
                <UiText accessibilityRole="header" style={[arabicTextDirection, { fontSize: 22, lineHeight: 30 }]} variant="displaySm" weight={700}>
                  {shown.book}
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
                onPress={onClose}
                testID={`${testID}-close`}
                variant="raised"
              />
            </View>
            <UiText tone="goldInk" variant="caption" weight={600}>
              {t('fiqh.sheet.label')}
            </UiText>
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
                {`«${shown.quote}»`}
              </UiText>
            </View>
          </Animated.View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    bottom: 0,
    justifyContent: 'flex-end',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
});
