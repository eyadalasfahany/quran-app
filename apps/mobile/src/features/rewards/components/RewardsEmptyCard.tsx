import { View } from 'react-native';

import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';
import { V2PillButton } from '@/shared/ui/V2PillButton';

/**
 * The first-use card of the rewards screen, as the frame: a gold card with the Amiri title, the body line, and one button
 * aligned to the start edge.
 */
export function RewardsEmptyCard({
  title,
  body,
  action,
  onAction,
  testID,
}: {
  title: string;
  body: string;
  action: string;
  onAction: () => void;
  testID?: string;
}) {
  return (
    <V2Card style={{ gap: 10, padding: 16, paddingHorizontal: 18 }} testID={testID} variant="gold">
      <UiText variant="displaySm">{title}</UiText>
      <UiText style={{ lineHeight: 22 }} tone="muted" variant="caption">
        {body}
      </UiText>
      <View style={{ alignItems: 'flex-start' }}>
        <V2PillButton label={action} onPress={onAction} testID={`${testID ?? 'rewards-empty'}-action`} />
      </View>
    </V2Card>
  );
}
