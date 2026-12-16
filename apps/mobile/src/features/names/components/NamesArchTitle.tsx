import { View } from 'react-native';

import { UiText } from '@/shared/ui';

import { NamesSourceLink } from './NamesSourceLink';

/** The 99 Names title inside the index arch (frame «AsmaaListV2»): «أسماء الله الحسنى» (Amiri 42) over the list's source line. */
export function NamesArchTitle({
  title,
  sourceLabel,
  onSourcePress,
  testID = 'names-arch-title',
}: {
  title: string;
  sourceLabel?: string;
  onSourcePress?: () => void;
  testID?: string;
}) {
  return (
    <View style={{ alignItems: 'center', gap: 8, width: 240 }} testID={testID}>
      <UiText accessibilityRole="header" align="center" style={{ fontSize: 42, lineHeight: 58 }} variant="displaySm">
        {title}
      </UiText>
      {sourceLabel ? (
        <NamesSourceLink align="center" label={sourceLabel} onPress={onSourcePress} testID={`${testID}-source`} variant="caption" />
      ) : null}
    </View>
  );
}
