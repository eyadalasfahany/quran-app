import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { ModalSheet } from '@/features/reader/components/ModalSheet';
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
 * The one-time «أخبار طيبة» sheet (ADR 0134): the app's sheet (ADR 0139). «نعم» and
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
  // One answer per showing: a second quick tap does nothing while the sheet closes.
  const answered = useRef(false);
  useEffect(() => {
    if (visible) {
      answered.current = false;
    }
  }, [visible]);

  const answer = (action: () => void) => {
    if (answered.current) {
      return;
    }
    answered.current = true;
    action();
  };

  return (
    <ModalSheet
      footer={
        <>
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
        </>
      }
      header={({ close }) => (
        <SheetHeader
          closeLabel={t('news.sheet.close')}
          closeTone="track"
          onClose={close}
          size="compact"
          testID={`${testID}-header`}
          title={t('news.sheet.title')}
        />
      )}
      onClose={() => answer(onNo)}
      onHidden={onHidden}
      surface="surfacePage"
      testID={testID}
      visible={visible}
    >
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
    </ModalSheet>
  );
}
