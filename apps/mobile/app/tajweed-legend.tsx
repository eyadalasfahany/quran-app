import { Stack } from 'expo-router';

import { SheetHost } from '@/features/reader/components/SheetHost';
import { sheetScreenOptions } from '@/features/reader/form-sheet';
import { TajweedLegendSheet } from '@/features/reader/screens/TajweedLegendSheet';

export default function TajweedLegendRoute() {
  return (
    <>
      <Stack.Screen options={sheetScreenOptions} />
      <SheetHost initialDetent="full">
        <TajweedLegendSheet />
      </SheetHost>
    </>
  );
}
