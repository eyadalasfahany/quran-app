import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { MODAL_ORIENTATIONS } from '@/core/layout/modal-orientations';
import { displayFontFamilies, useTheme } from '@/core/theme';
import { SHEET_CARD_MAX_WIDTH } from '@/features/reader/form-sheet';
import { UiText, useContrastColors } from '@/shared/ui';

/** The khatma sheets' card (screens/, #KhatmaRangeSheet): grabber, title, optional note, then the content. */
export function KhatmaSheet({
  title,
  note,
  onClose,
  children,
  testID,
}: {
  title: string;
  note?: string;
  onClose: () => void;
  children: ReactNode;
  testID: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent supportedOrientations={MODAL_ORIENTATIONS} transparent visible>
      <View style={{ alignItems: 'center', flex: 1, justifyContent: 'flex-end' }} testID={testID}>
        <Pressable
          accessibilityLabel={t('common.cancel')}
          accessibilityRole="button"
          onPress={onClose}
          style={{ backgroundColor: theme.colors.scrim, bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 }}
          testID={`${testID}-scrim`}
        />
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: theme.colors.surface,
            borderTopEndRadius: theme.radius.xl,
            borderTopStartRadius: theme.radius.xl,
            maxHeight: height - insets.top - theme.space[4],
            maxWidth: SHEET_CARD_MAX_WIDTH,
            paddingTop: 10,
            width: '100%',
          }}
          testID={`${testID}-card`}
        >
          <View style={{ alignSelf: 'center', backgroundColor: colors.line, borderRadius: 3, height: 5, width: 36 }} />
          <ScrollView
            {...HIDDEN_SCROLL_INDICATORS}
            contentContainerStyle={{
              gap: 14,
              paddingBottom: Math.max(40, insets.bottom + theme.space[4]),
              paddingHorizontal: theme.space[5],
              paddingTop: 14,
            }}
            style={{ flexGrow: 0 }}
          >
            <UiText accessibilityRole="header" style={{ fontFamily: displayFontFamilies[700], fontSize: 24 }} variant="headline">
              {title}
            </UiText>
            {note === undefined ? null : (
              <UiText tone="muted" variant="subhead">
                {note}
              </UiText>
            )}
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
