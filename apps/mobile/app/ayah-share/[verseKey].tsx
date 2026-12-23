import { Stack, useLocalSearchParams } from 'expo-router';

import { SheetHost } from '@/features/reader/components/SheetHost';
import { sheetScreenOptions } from '@/features/reader/form-sheet';
import { AyahShareScreen } from '@/features/reader/share/screens/AyahShareScreen';

function routeVerseKey(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

export default function AyahShareRoute() {
  const params = useLocalSearchParams<{ verseKey: string }>();
  return (
    <>
      <Stack.Screen options={sheetScreenOptions} />
      <SheetHost initialDetent="full">
        <AyahShareScreen verseKey={routeVerseKey(params.verseKey)} />
      </SheetHost>
    </>
  );
}
