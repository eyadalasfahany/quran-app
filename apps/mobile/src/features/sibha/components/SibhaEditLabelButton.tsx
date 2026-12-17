import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText } from '@/shared/ui';

import type { SibhaLabelInput } from './SibhaLabelField';

const CHEVRON: IconName = { ios: 'chevron.down', android: 'expand_more' };
// Figma's row is 25 pt; the slop above and below lifts the touch area to 45 pt.
const ROW = 25;
const SLOP = 10;

/**
 * «تعديل التسمية» under the label (screens/, #Sibha, SibhaV2): the words in gold, then a 12 pt chevron. Pressing it
 * focuses the label field, so the user can type straight away. It draws 25 pt tall, as in Figma, and its touch area
 * reaches 44 pt through hitSlop.
 */
export function SibhaEditLabelButton({
  inputRef,
  testID = 'sibha-edit-label',
}: {
  inputRef: RefObject<SibhaLabelInput | null>;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  // Figma: gold under the label in both themes («غيّر الذكر»).
  const accent = theme.name === 'dark' ? theme.colors.gold : theme.colors.goldInk;

  return (
    <Pressable
      accessibilityLabel={t('sibha.editLabel')}
      accessibilityRole="button"
      hitSlop={{ bottom: SLOP, top: SLOP }}
      onPress={() => inputRef.current?.focus()}
      style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[1], justifyContent: 'center', minHeight: ROW }}
      testID={testID}
    >
      <UiText numberOfLines={1} style={{ color: accent }} variant="label">
        {t('sibha.editLabel')}
      </UiText>
      <Icon color={accent} name={CHEVRON} size={12} testID={`${testID}-icon`} />
    </Pressable>
  );
}
