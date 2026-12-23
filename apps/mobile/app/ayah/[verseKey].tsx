import { Stack, useLocalSearchParams } from 'expo-router';

import { isSvgMushafKey } from '@/core/mushaf-pack';
import { sheetScreenOptions } from '@/features/reader/form-sheet';
import { AyahSheetScreen } from '@/features/reader/screens/AyahSheetScreen';

function routeVerseKey(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

export default function AyahRoute() {
  const params = useLocalSearchParams<{ verseKey: string; riwayah?: string; numbering?: string }>();
  // A tap on a non-Hafs page carries its riwayah; anything else (a link, an unknown value) is Hafs.
  const riwayah = routeVerseKey(params.riwayah);
  const shown = isSvgMushafKey(riwayah) ? riwayah : 'hafs';
  // A Reading or Focus tap on a riwayah sends Hafs keys (numbering=hafs); a riwayah page tap sends its own numbers.
  const numbering = shown === 'hafs' || routeVerseKey(params.numbering) === 'hafs' ? 'hafs' : 'riwayah';
  return (
    <>
      <Stack.Screen options={sheetScreenOptions} />
      <AyahSheetScreen
        initialTab="actions"
        numbering={numbering}
        riwayah={shown}
        verseKey={routeVerseKey(params.verseKey)}
      />
    </>
  );
}
