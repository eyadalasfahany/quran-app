import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { arabicTextDirection } from '@/shared/ui/textStyles';
import { UiText } from '@/shared/ui/UiText';
import { spokenComma } from '@/shared/ui/v2-tone';

export type QuizOptionState = 'idle' | 'selected' | 'right' | 'wrong';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };
const CROSS: IconName = { ios: 'xmark', android: 'close' };

/**
 * One answer option as a radio. Right and wrong are shown by icon and words as well as colour, and spoken as words. The
 * option the reader chose is checked; `chosen` marks it when it is also the right one. The text is the stored text, RTL.
 */
export function QuizOption({
  text,
  state,
  chosen = false,
  onPress,
  large = false,
  testID,
}: {
  text: string;
  state: QuizOptionState;
  /** The reader's own answer (checked), once the question is revealed. */
  chosen?: boolean;
  onPress?: () => void;
  /** A larger text size for the wide layouts. */
  large?: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const { colors } = theme;
  const comma = spokenComma(locale);
  const checked = state === 'selected' || chosen;
  const revealed = state === 'right' || state === 'wrong';
  const tone = state === 'wrong' ? colors.danger : state === 'idle' ? colors.goldBright : colors.brand;
  const frame = state === 'idle' ? colors.cardStroke : state === 'wrong' ? colors.danger : colors.brand;

  let label: string | null = null;
  if (state === 'right') label = chosen ? t('quiz.option.rightChosen') : t('quiz.option.right');
  if (state === 'wrong') label = t('quiz.option.wrong');

  const words = [text, state === 'idle' ? null : t(`quiz.option.state.${state}`)].filter((part): part is string => part !== null);

  return (
    <Pressable
      accessibilityLabel={words.join(comma)}
      accessibilityRole="radio"
      accessibilityState={{ checked, disabled: onPress === undefined }}
      disabled={onPress === undefined}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: colors.surfaceRaised,
        borderColor: frame,
        borderRadius: theme.radius.lg,
        borderWidth: 1.5,
        flexDirection: 'row',
        gap: 12,
        minHeight: large ? 80 : 60,
        overflow: 'hidden',
        opacity: pressed ? theme.opacity.pressed : 1,
        paddingHorizontal: large ? 24 : 16,
        paddingVertical: 12,
      })}
      testID={testID}
    >
      {revealed ? (
        <View pointerEvents="none" style={{ backgroundColor: tone, bottom: 0, left: 0, opacity: 0.08, position: 'absolute', right: 0, top: 0 }} />
      ) : null}
      <View
        style={{
          alignItems: 'center',
          backgroundColor: revealed ? tone : 'transparent',
          borderColor: tone,
          borderRadius: 12,
          borderWidth: state === 'selected' ? 7 : 1.5,
          height: 24,
          justifyContent: 'center',
          width: 24,
        }}
      >
        {revealed ? (
          <Icon color={colors.onBrand} name={state === 'wrong' ? CROSS : CHECK} size={14} />
        ) : null}
      </View>
      <UiText style={{ flex: 1, ...arabicTextDirection, ...(large ? { fontSize: 22, lineHeight: 35 } : { lineHeight: 27 }) }} variant="headline" weight={500}>
        {text}
      </UiText>
      {label === null ? null : (
        <UiText style={{ color: tone }} testID={testID ? `${testID}-label` : undefined} variant="label" weight={600}>
          {label}
        </UiText>
      )}
    </Pressable>
  );
}
