import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Modal, Platform, Pressable, View } from 'react-native';

import { MODAL_ORIENTATIONS } from '@/core/layout/modal-orientations';
import { formatNumber, useLocale } from '@/core/i18n';
import { displayFontFamilies, useTheme } from '@/core/theme';
import { Button, UiText, useContrastColors } from '@/shared/ui';

import { SIBHA_LABEL_MAX } from '../data/model';
import { SibhaLabelField } from './SibhaLabelField';

/**
 * The label sheet (screens/, #Sibha, SibhaV2LabelSheet): a card that rises from the bottom over a dimmed screen, with a
 * grabber, the title and a short note, the label field, a length counter, and save and cancel. A plain RN Modal, like the
 * custom target sheet. Save is always on: an empty label removes the label.
 */
export function SibhaLabelSheet({
  visible,
  initialValue,
  onSave,
  onClose,
  testID = 'sibha-label-sheet',
}: {
  visible: boolean;
  initialValue: string;
  onSave: (label: string) => void;
  onClose: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const colors = useContrastColors();
  const [text, setText] = useState(initialValue);
  // Each opening starts from the saved label, not from the last edit. The reset happens while rendering (React's
  // pattern for state that follows a prop), not in an effect.
  const [opened, setOpened] = useState({ initialValue, visible });
  if (opened.visible !== visible || opened.initialValue !== initialValue) {
    setOpened({ initialValue, visible });
    if (visible) {
      setText(initialValue);
    }
  }

  const save = () => onSave(text.trim());
  const counter = t('sibha.labelCount', { current: formatNumber(text.length, locale), max: formatNumber(SIBHA_LABEL_MAX, locale) });

  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent supportedOrientations={MODAL_ORIENTATIONS} transparent visible={visible}>
      {/* The card rises with the keyboard, so the field stays in view (ADR 0036). */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} testID={`${testID}-keyboard`}>
        <View style={{ flex: 1, justifyContent: 'flex-end' }} testID={testID}>
          <Pressable
            accessibilityLabel={t('sibha.close')}
            accessibilityRole="button"
            onPress={onClose}
            style={{ backgroundColor: theme.colors.scrim, bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 }}
            testID={`${testID}-scrim`}
          />
          <View
            style={{
              backgroundColor: theme.colors.surfaceRaised,
              borderTopEndRadius: theme.radius.hero,
              borderTopStartRadius: theme.radius.hero,
              gap: theme.space[3],
              paddingBottom: 40,
              paddingHorizontal: theme.space[5],
              paddingTop: 10,
            }}
            testID={`${testID}-card`}
          >
            <View
              style={{ alignSelf: 'center', backgroundColor: colors.line, borderRadius: 3, height: 5, width: 36 }}
              testID={`${testID}-grabber`}
            />
            <UiText accessibilityRole="header" style={{ fontFamily: displayFontFamilies[700], fontSize: 24 }} variant="headline">
              {t('sibha.labelTitle')}
            </UiText>
            <UiText tone="muted" variant="subhead">
              {t('sibha.labelBody')}
            </UiText>
            <SibhaLabelField autoFocus onChangeText={setText} onSubmitEditing={save} value={text} testID={`${testID}-input`} />
            <UiText style={{ alignSelf: 'flex-end', marginTop: -theme.space[2] }} testID={`${testID}-counter`} tone="muted" variant="label">
              {counter}
            </UiText>
            <Button label={t('sibha.labelSave')} onPress={save} stretch testID={`${testID}-save`} variant="primary" />
            <Button label={t('common.cancel')} onPress={onClose} stretch testID={`${testID}-cancel`} variant="ghost" />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
