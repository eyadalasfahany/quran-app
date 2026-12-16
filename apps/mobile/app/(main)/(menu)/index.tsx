import { TabIntroGate } from '@/features/onboarding/components/TabIntroGate';
import { MenuScreen } from '@/features/menu/screens/MenuScreen';

export default function MenuRoute() {
  return (
    <>
      <MenuScreen />
      <TabIntroGate id="menu" />
    </>
  );
}
