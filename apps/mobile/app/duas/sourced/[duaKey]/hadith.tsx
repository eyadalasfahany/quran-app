import { useLocalSearchParams } from 'expo-router';

import { DuaHadithDetailScreen } from '@/features/duas/screens/DuaHadithDetailScreen';

/** The whole hadith of a HadeethEnc excerpt (ADR 0105): its own `dua_hadith` row. */
export default function DuaSourcedHadithRoute() {
  const { duaKey } = useLocalSearchParams<{ duaKey: string }>();

  return <DuaHadithDetailScreen duaKey={typeof duaKey === 'string' ? duaKey : ''} source="sourced" />;
}
