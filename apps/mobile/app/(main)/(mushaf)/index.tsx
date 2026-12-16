import { TabIntroGate } from '@/features/onboarding/components/TabIntroGate';
import { IndexScreen } from '@/features/library/screens/IndexScreen';

export default function MushafScreen() {
  return (
    <>
      <IndexScreen />
      <TabIntroGate id="mushaf" />
    </>
  );
}
