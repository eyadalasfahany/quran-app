import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';

import type { QuizQuestionState } from '../data/types';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };
const CROSS: IconName = { ios: 'xmark', android: 'close' };

/**
 * A question's state at a glance: a brand disc with a check for right, a danger disc with a cross for wrong, and an empty
 * gold ring for a new question. The state is also spelled out in words by the row that holds the mark, so it is hidden here.
 */
export function QuizStatusMark({ state, size = 28, testID }: { state: QuizQuestionState; size?: number; testID?: string }) {
  const { colors } = useTheme();
  const radius = size / 2;

  if (state === 'new') {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ borderColor: colors.goldBright, borderRadius: radius, borderWidth: 2, height: size, width: size }}
        testID={testID}
      />
    );
  }

  const right = state === 'right';
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        alignItems: 'center',
        backgroundColor: right ? colors.brand : colors.danger,
        borderRadius: radius,
        height: size,
        justifyContent: 'center',
        width: size,
      }}
      testID={testID}
    >
      <Icon color={colors.onBrand} name={right ? CHECK : CROSS} size={Math.round(size * 0.55)} />
    </View>
  );
}
