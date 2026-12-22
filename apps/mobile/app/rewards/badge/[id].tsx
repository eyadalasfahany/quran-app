import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { SheetHost } from '@/features/reader/components/SheetHost';
import { sheetScreenOptions } from '@/features/reader/form-sheet';
import { BadgeDetailSheet } from '@/features/rewards/screens/BadgeDetailSheet';
import { badgeIdParam } from '@/features/rewards/route-params';

export default function BadgeRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  return (
    <>
      <Stack.Screen options={sheetScreenOptions} />
      <SheetHost>
        <BadgeDetailSheet id={badgeIdParam(id)} onClose={() => router.back()} />
      </SheetHost>
    </>
  );
}
