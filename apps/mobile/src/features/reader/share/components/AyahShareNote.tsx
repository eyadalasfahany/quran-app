import { UiText } from '@/shared/ui';

/** The line under the image's controls: why a range stopped (ayah cap, fit limit). Nothing when there is no message. */
export function AyahShareNote({ message, testID = 'ayah-share-note' }: { message: string | null; testID?: string }) {
  if (message === null) {
    return null;
  }
  return (
    <UiText
      accessibilityLiveRegion="polite"
      accessibilityRole="text"
      align="center"
      testID={testID}
      tone="muted"
      variant="caption"
    >
      {message}
    </UiText>
  );
}
