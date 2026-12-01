import { useLocalSearchParams } from 'expo-router';

import { DuaSourcedDetailScreen } from '@/features/duas/screens/DuaSourcedDetailScreen';

/** One Duas v2 sourced dua, opened by its key (ADR 0105). Its pager is the category, when opened from one. */
export default function DuaSourcedDetailRoute() {
  const { duaKey } = useLocalSearchParams<{ duaKey: string }>();

  return <DuaSourcedDetailScreen duaKey={typeof duaKey === 'string' ? duaKey : ''} />;
}
