import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';

/** One line saying why the last request failed, read out when it appears. */
export function RoomErrorText({ text, testID = 'room-error-text' }: { text: string; testID?: string }) {
  const { colors } = useTheme();
  return (
    <UiText accessibilityLiveRegion="polite" align="center" style={{ color: colors.danger, fontSize: 13 }} testID={testID} variant="caption">
      {text}
    </UiText>
  );
}
