import { useLocalSearchParams } from 'expo-router';

import { ReaderScreen } from '@/features/reader/screens/ReaderScreen';

function routeVerseKey(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

export default function ReadRoute() {
  const params = useLocalSearchParams<{ verseKey: string; place?: string; khatma?: string }>();
  const khatmaPlanId = routeVerseKey(params.khatma);
  return (
    <ReaderScreen
      khatmaPlanId={khatmaPlanId === '' ? null : khatmaPlanId}
      markPlace={params.place === 'brief' ? 'brief' : params.place === '1'}
      verseKey={routeVerseKey(params.verseKey)}
    />
  );
}
