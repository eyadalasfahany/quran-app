import { useLocalSearchParams } from 'expo-router';

import { KhatmaFormScreen } from '@/features/khatma/screens/KhatmaFormScreen';

/** `/khatma/form` starts a khatma; `/khatma/form?id=…` edits that one. */
export default function KhatmaFormRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <KhatmaFormScreen planId={typeof id === 'string' ? id : undefined} />;
}
