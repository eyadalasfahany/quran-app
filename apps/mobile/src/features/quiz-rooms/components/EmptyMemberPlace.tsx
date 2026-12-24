import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { useAvatarSize } from '../hooks/useAvatarSize';


/** A free place in the room: a dashed circle, decorative (the count line says how many are missing). */
export function EmptyMemberPlace({ testID }: { testID?: string }) {
  const size = useAvatarSize();
  const { colors } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        alignSelf: 'center',
        borderColor: colors.line,
        borderRadius: size / 2,
        borderStyle: 'dashed',
        borderWidth: 1.5,
        height: size,
        width: size,
      }}
      testID={testID}
    />
  );
}
