import { TabIntroGate } from '@/features/onboarding/components/TabIntroGate';
import { ListenScreen } from '@/features/audio/screens/ListenScreen';

export default function ListenRoute() {
  return (
    <>
      <ListenScreen />
      <TabIntroGate id="listen" />
    </>
  );
}
