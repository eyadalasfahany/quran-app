import { TabIntroGate } from '@/features/onboarding/components/TabIntroGate';
import { HomeScreen } from '@/features/home/screens/HomeScreen';

export default function HomeRoute() {
  return (
    <>
      <HomeScreen />
      <TabIntroGate id="home" />
    </>
  );
}
