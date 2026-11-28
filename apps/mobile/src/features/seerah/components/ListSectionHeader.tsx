import { UiText } from '@/shared/ui';

/**
 * A book heading in the list view (frame SeerahList): the section's own Arabic title, small and gold, above its events. It
 * stays Arabic in English and is a real heading for screen readers.
 */
export function ListSectionHeader({ title, testID }: { title: string; testID?: string }) {
  return (
    <UiText accessibilityRole="header" tone="goldInk" variant="caption" weight={600} testID={testID}>
      {title}
    </UiText>
  );
}
