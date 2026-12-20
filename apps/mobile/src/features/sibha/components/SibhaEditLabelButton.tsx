import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText } from '@/shared/ui';

const ADD: IconName = { ios: 'plus', android: 'add' };
const EDIT: IconName = { ios: 'pencil', android: 'edit' };
// The pill draws 36 pt when there is no label and 32 pt under one (frame SibhaV2 and SibhaV2LabelSheet). hitSlop
// lifts the touch area to 44 pt either way.
const TOUCH = 44;

/**
 * The label pill under the counter (screens/, #Sibha, SibhaV2 and SibhaV2LabelSheet). With no label it reads «أضف تسمية»
 * with a plus; with one it reads «تعديل» with a pencil, a little smaller. Both are glass pills in gold. Pressing either
 * opens the label sheet, which the screen owns.
 */
export function SibhaEditLabelButton({
  hasLabel,
  onPress,
  testID = 'sibha-edit-label',
}: {
  hasLabel: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  // Figma: gold under the label in both themes («غيّر الذكر»).
  const accent = theme.name === 'dark' ? theme.colors.gold : theme.colors.goldInk;
  const height = hasLabel ? 32 : 36;
  const text = hasLabel ? t('sibha.editLabel') : t('sibha.addLabel');

  return (
    <Pressable
      accessibilityLabel={text}
      accessibilityRole="button"
      hitSlop={{ bottom: (TOUCH - height) / 2, top: (TOUCH - height) / 2 }}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: pressed ? theme.colors.glassSelected : theme.colors.glassFill,
        borderColor: theme.colors.glassStroke,
        borderRadius: theme.radius.pill,
        borderWidth: 1,
        flexDirection: 'row',
        gap: 6,
        height,
        justifyContent: 'center',
        marginTop: hasLabel ? 0 : 10,
        paddingHorizontal: hasLabel ? 12 : 14,
      })}
      testID={testID}
    >
      <Icon color={accent} name={hasLabel ? EDIT : ADD} size={14} testID={`${testID}-icon`} />
      <UiText numberOfLines={1} style={{ color: accent, fontSize: 13 }} variant="label">
        {text}
      </UiText>
    </Pressable>
  );
}
