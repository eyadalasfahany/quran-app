import { View } from 'react-native';

import type { QuizOption as QuizOptionData } from '../data/types';

import { QuizOption, type QuizOptionState } from './QuizOption';

/**
 * The options of one question as a radio group, in the order the pack stores them. Before the answer, `selected` is the
 * option the reader is weighing and `onSelect` picks it. Once `revealed`, the right option is marked, and `selected` is the
 * reader's own answer, marked as wrong when it is not the right one.
 */
export function QuizOptions({
  options,
  selected,
  revealed,
  onSelect,
  large = false,
  testID,
}: {
  options: readonly QuizOptionData[];
  selected: number | null;
  revealed: boolean;
  onSelect?: (position: number) => void;
  large?: boolean;
  testID?: string;
}) {
  const ordered = [...options].sort((a, b) => a.position - b.position);

  return (
    <View accessibilityRole="radiogroup" style={{ gap: large ? 14 : 10 }} testID={testID}>
      {ordered.map((option) => {
        const chosen = selected === option.position;
        let state: QuizOptionState = chosen ? 'selected' : 'idle';
        if (revealed) {
          state = option.isRight ? 'right' : chosen ? 'wrong' : 'idle';
        }
        return (
          <QuizOption
            chosen={revealed && chosen}
            key={option.position}
            large={large}
            onPress={revealed || onSelect === undefined ? undefined : () => onSelect(option.position)}
            state={state}
            testID={testID ? `${testID}-${option.position}` : undefined}
            text={option.text}
          />
        );
      })}
    </View>
  );
}
