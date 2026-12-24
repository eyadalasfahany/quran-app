import { useTheme } from '@/core/theme';
import { V2PillButton } from '@/shared/ui/V2PillButton';

/** «شارك الرابط»: the share pill in the lobby's arch. The phone's share sheet opens from `onPress`. */
export function ShareLinkButton({
  label,
  onPress,
  testID = 'share-link-button',
}: {
  label: string;
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <V2PillButton
      chevron={false}
      icon={{ ios: 'square.and.arrow.up', android: 'ios_share' }}
      label={label}
      onPress={onPress}
      testID={testID}
      tone={theme.name === 'dark' ? 'gold' : 'brand'}
    />
  );
}
