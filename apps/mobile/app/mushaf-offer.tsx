import { Stack } from 'expo-router';

import { SheetHost } from '@/features/reader/components/SheetHost';
import { sheetScreenOptions } from '@/features/reader/form-sheet';
import { MushafOfferScreen } from '@/features/reader/screens/MushafOfferScreen';

export default function MushafOfferRoute() {
  return (
    <>
      <Stack.Screen options={sheetScreenOptions} />
      <SheetHost initialDetent="mid">
        <MushafOfferScreen />
      </SheetHost>
    </>
  );
}
