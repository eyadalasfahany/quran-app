import { UiText } from '@/shared/ui';

/** A section's gold label («قل», «اقرأ»). */
export function PrayerGuideSectionLabel({ label, testID = 'prayer-guide-section-label' }: { label: string; testID?: string }) {
  return (
    <UiText testID={testID} tone="goldInk" variant="caption" weight={600}>
      {label}
    </UiText>
  );
}
