import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { MODAL_ORIENTATIONS } from '@/core/layout/modal-orientations';
import { useTheme } from '@/core/theme';
import { SHEET_CARD_MAX_WIDTH } from '@/features/reader/form-sheet';
import {
  ConfirmDialogButton,
  Icon,
  SheetHeader,
  UiText,
  type IconName,
} from '@/shared/ui';

const BELL: IconName = { ios: 'bell', android: 'notifications' };

// The frame's disc is 64 pt and the bell 28 pt.
const DISC_SIZE = 64;
const BELL_SIZE = 28;

/**
 * The one-time «أخبار طيبة» sheet (ADR 0134): a bottom sheet in the same Modal pattern as the Settings sheets. «نعم» and
 * «لا، شكرًا» answer it; the close button, the scrim and Android back all mean no. A second tap on an answer does nothing,
 * and the body scrolls when large text does not fit.
 */
export function NewsSheet({
  visible,
  onYes,
  onNo,
  onHidden,
  testID = 'news-sheet',
}: {
  visible: boolean;
  onYes: () => void;
  onNo: () => void;
  /** After the sheet has fully hidden: iOS's Modal `onDismiss`, and on Android as soon as `visible` turns false. */
  onHidden?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  // One answer per showing: a second quick tap does nothing while the sheet closes.
  const answered = useRef(false);
  useEffect(() => {
    if (visible) {
      answered.current = false;
    }
  }, [visible]);

  // Android's Modal has no onDismiss; it is gone as soon as `visible` turns false.
  const wasVisible = useRef(visible);
  useEffect(() => {
    if (wasVisible.current && !visible && Platform.OS !== 'ios') {
      onHidden?.();
    }
    wasVisible.current = visible;
  }, [onHidden, visible]);

  const answer = (action: () => void) => {
    if (answered.current) {
      return;
    }
    answered.current = true;
    action();
  };

  return (
    <Modal
      animationType="fade"
      onDismiss={onHidden}
      onRequestClose={() => answer(onNo)}
      supportedOrientations={MODAL_ORIENTATIONS}
      transparent
      visible={visible}
    >
      <View style={{ backgroundColor: theme.colors.scrim, flex: 1, justifyContent: 'flex-end' }} testID={testID}>
        <Pressable
          accessible={false}
          onPress={() => answer(onNo)}
          style={{ bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 }}
          testID={`${testID}-backdrop`}
        />
        <View
          accessibilityViewIsModal
          style={{
            alignSelf: 'center',
            backgroundColor: theme.colors.surfacePage,
            borderTopLeftRadius: theme.radius.xl,
            borderTopRightRadius: theme.radius.xl,
            gap: theme.space[3],
            maxHeight: windowHeight * 0.9,
            maxWidth: SHEET_CARD_MAX_WIDTH,
            paddingBottom: Math.max(insets.bottom, theme.space[4]),
            paddingHorizontal: theme.space[4],
            paddingTop: theme.space[3],
            width: '100%',
          }}
        >
          <SheetHeader
            closeLabel={t('news.sheet.close')}
            closeTone="track"
            onClose={() => answer(onNo)}
            size="compact"
            testID={`${testID}-header`}
            title={t('news.sheet.title')}
          />
          <ScrollView {...HIDDEN_SCROLL_INDICATORS} bounces={false} style={{ flexShrink: 1 }} testID={`${testID}-body`}>
            <View style={{ alignItems: 'center', gap: theme.space[3] }}>
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={{
                  alignItems: 'center',
                  backgroundColor: theme.colors.highlightGold,
                  borderRadius: DISC_SIZE / 2,
                  height: DISC_SIZE,
                  justifyContent: 'center',
                  width: DISC_SIZE,
                }}
                testID={`${testID}-icon`}
              >
                <Icon color={theme.colors.brand} name={BELL} size={BELL_SIZE} />
              </View>
              <UiText accessibilityRole="header" align="center" style={{ fontSize: 22, lineHeight: 33 }} variant="displaySm">
                {t('news.sheet.question')}
              </UiText>
              <UiText align="center" style={{ lineHeight: 25 }} tone="muted" variant="subhead">
                {t('news.sheet.body')}
              </UiText>
            </View>
          </ScrollView>
          <ConfirmDialogButton label={t('news.sheet.yes')} onPress={() => answer(onYes)} style={{ alignSelf: 'stretch' }} testID={`${testID}-yes`} tone="brand" />
          <Pressable
            accessibilityLabel={t('news.sheet.no')}
            accessibilityRole="button"
            onPress={() => answer(onNo)}
            style={{ alignItems: 'center', justifyContent: 'center', minHeight: theme.size.touchTarget }}
            testID={`${testID}-no`}
          >
            <UiText variant="headline">{t('news.sheet.no')}</UiText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
