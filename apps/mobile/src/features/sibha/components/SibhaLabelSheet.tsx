import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { ModalSheet } from '@/features/reader/components/ModalSheet';
import { Button, SheetTitle, UiText } from '@/shared/ui';

import { SIBHA_LABEL_MAX } from '../data/model';
import { SibhaLabelField } from './SibhaLabelField';

/**
 * The label sheet (screens/, #Sibha, SibhaV2LabelSheet): the app's sheet (ADR 0139) with the
 * title and a short note, the label field, a length counter, and save and cancel. The keyboard lifts it to full. Save is always on: an empty label removes the label.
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
    <ModalSheet onClose={onClose} testID={testID} visible={visible}>
      <SheetTitle>{t('sibha.labelTitle')}</SheetTitle>
      <UiText tone="muted" variant="subhead">
        {t('sibha.labelBody')}
      </UiText>
      <SibhaLabelField autoFocus onChangeText={setText} onSubmitEditing={save} value={text} testID={`${testID}-input`} />
      <UiText style={{ alignSelf: 'flex-end', marginTop: -theme.space[2] }} testID={`${testID}-counter`} tone="muted" variant="label">
        {counter}
      </UiText>
      <Button label={t('sibha.labelSave')} onPress={save} stretch testID={`${testID}-save`} variant="primary" />
      <Button label={t('common.cancel')} onPress={onClose} stretch testID={`${testID}-cancel`} variant="ghost" />
    </ModalSheet>
  );
}
