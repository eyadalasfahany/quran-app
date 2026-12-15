import { V2GroupTitle } from '@/shared/ui';

/** A section label on Azkar screens («أذكار اليوم», «المواضيع»): a worship-gold group title, as the v2 menu draws it. */
export function AzkarSectionTitle({ title, testID = 'azkar-section-title' }: { title: string; testID?: string }) {
  return <V2GroupTitle testID={testID} title={title} tone="gold" />;
}
