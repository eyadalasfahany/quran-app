import { useTheme } from '@/core/theme';
import { Button } from '@/shared/ui/Button';
import { V2PillButton } from '@/shared/ui/V2PillButton';

const HEIGHT = 52;

/**
 * The room screens' full-width button, 52 pt tall (frames QuizRoom*): the brand pill (gold in the dark theme), the plain
 * white pill for the second action, and the quiet track pill when it cannot be pressed yet («بانتظار خالد»).
 */
export function RoomActionButton({
  label,
  onPress,
  tone = 'primary',
  disabled = false,
  testID,
}: {
  label: string;
  onPress: () => void;
  tone?: 'primary' | 'plain';
  disabled?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  if (disabled) {
    return <Button disabled label={label} onPress={onPress} stretch style={{ backgroundColor: theme.colors.cardStroke, minHeight: HEIGHT }} testID={testID} variant="primary" />;
  }
  return (
    <V2PillButton
      chevron={false}
      fullWidth
      label={label}
      onPress={onPress}
      testID={testID}
      tone={tone === 'plain' ? 'plain' : theme.name === 'dark' ? 'gold' : 'brand'}
    />
  );
}
