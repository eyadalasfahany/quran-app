import { Stack, useLocalSearchParams } from 'expo-router';

import { SheetHost } from '@/features/reader/components/SheetHost';
import { sheetScreenOptions, TALL_SHEET_RATIO } from '@/features/reader/form-sheet';
import { BadgeDetailSheet } from '@/features/rewards/screens/BadgeDetailSheet';
import { badgeIdParam } from '@/features/rewards/route-params';

export default function BadgeRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <>
      <Stack.Screen options={sheetScreenOptions} />
      <SheetHost openRatio={TALL_SHEET_RATIO} testID="badge-sheet">
        <BadgeDetailSheet id={badgeIdParam(id)} />
      </SheetHost>
    </>
  );
}
