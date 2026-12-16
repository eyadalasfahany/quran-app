import { goBackOr, MENU_TAB } from '@/core/navigation/go-back';
import { TabIntroGate } from '@/features/onboarding/components/TabIntroGate';
import { ListenScreen } from '@/features/audio/screens/ListenScreen';

/** The الاستماع screen pushed from the native tab bar when fiqh is on (`/listen`). Back returns to the Menu. */
export default function ListenRoute() {
  return (
    <>
      <ListenScreen onBack={() => goBackOr(MENU_TAB)} />
      <TabIntroGate id="listen" />
    </>
  );
}
