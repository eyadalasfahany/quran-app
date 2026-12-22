import { Pressable } from 'react-native';

import { UiText } from '@/shared/ui/UiText';

/** The sheet's text close button, as the frame: 44 pt tall at least, ink text at the body size, weight 500. */
export function SheetCloseButton({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={{ alignItems: 'center', justifyContent: 'center', minHeight: 44, paddingHorizontal: 12 }} testID={testID}>
      <UiText variant="body" weight={500}>
        {label}
      </UiText>
    </Pressable>
  );
}
