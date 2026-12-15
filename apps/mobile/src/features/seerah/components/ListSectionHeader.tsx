import { V2GroupTitle } from '@/shared/ui';

/** A section heading in the Seerah list (frame SeerahList): a v2 group title in the knowledge tone (blue). */
export function ListSectionHeader({ title, testID }: { title: string; testID?: string }) {
  return <V2GroupTitle testID={testID} title={title} tone="blue" />;
}
