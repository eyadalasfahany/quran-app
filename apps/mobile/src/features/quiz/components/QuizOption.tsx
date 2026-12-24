import type { ReactNode } from 'react';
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
  subtitle,
  marks,
  marksBelow,
  note,
  wrongTone = 'danger',
  dimmed = false,
  testID,
}: {
  text: string;
  state: QuizOptionState;
  /** The reader's own answer (checked), once the question is revealed. */
  chosen?: boolean;
  onPress?: () => void;
  /** A larger text size for the wide layouts. */
  large?: boolean;
  /** A line under the text in the option's tone («الإجابة الصحيحة»), in place of the end label (the rooms' reveal). */
  subtitle?: string;
  /** Marks at the end of the row, after the text (the members who chose it, in a room's reveal). */
  marks?: ReactNode;
  /** The same marks on their own line under the text, when there are too many for the end of the row. */
  marksBelow?: ReactNode;
  /** What the marks say, in words, spoken after the option («اختارها: مريم، عمر»). */
  note?: string;
  /** `rose` draws the wrong choice in the rooms' rose (the tokens' tile rose); `danger` is the solo quiz's. */
  wrongTone?: 'danger' | 'rose';
  /** Fades an option nobody chose in a revealed or locked question (the rooms). */
  dimmed?: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const { colors } = theme;
  const comma = spokenComma(locale);
  const checked = state === 'selected' || chosen;
  const revealed = state === 'right' || state === 'wrong';
  const wrongInk = wrongTone === 'rose' ? colors.tileRoseInk : colors.danger;
  const tone = state === 'wrong' ? wrongInk : state === 'idle' ? colors.goldBright : colors.brand;
  const frame = state === 'idle' ? colors.cardStroke : state === 'wrong' ? wrongInk : colors.brand;

  let label: string | null = null;
  if (state === 'right') label = chosen ? t('quiz.option.rightChosen') : t('quiz.option.right');
  if (state === 'wrong') label = t('quiz.option.wrong');

  const words = [text, state === 'idle' ? null : t(`quiz.option.state.${state}`), note].filter((part): part is string => typeof part === 'string');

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
        opacity: dimmed ? theme.opacity.disabled : pressed ? theme.opacity.pressed : 1,
        paddingHorizontal: large ? 24 : 16,
        paddingVertical: 12,
      })}
      testID={testID}
    >
      {revealed ? (
        <View
          pointerEvents="none"
          style={
            wrongTone === 'rose' && state === 'wrong'
              ? { backgroundColor: colors.tileRose, bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 }
              : { backgroundColor: tone, bottom: 0, left: 0, opacity: 0.08, position: 'absolute', right: 0, top: 0 }
          }
        />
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
      <View style={{ flex: 1, minWidth: 0 }}>
        <UiText style={{ ...arabicTextDirection, ...(large ? { fontSize: 22, lineHeight: 35 } : { lineHeight: 27 }) }} variant="headline" weight={500}>
          {text}
        </UiText>
        {subtitle === undefined ? null : (
          <UiText style={{ color: tone, ...arabicTextDirection }} testID={testID ? `${testID}-subtitle` : undefined} variant="caption" weight={600}>
            {subtitle}
          </UiText>
        )}
        {marksBelow ? <View style={{ paddingTop: 8 }}>{marksBelow}</View> : null}
      </View>
      {marks === undefined || marks === null ? null : marks}
      {subtitle !== undefined || label === null ? null : (
        <UiText style={{ color: tone }} testID={testID ? `${testID}-label` : undefined} variant="label" weight={600}>
          {label}
        </UiText>
      )}
    </Pressable>
  );
}
