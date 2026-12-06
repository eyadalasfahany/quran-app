// Production fiqh tab (ADR 0107), frames in screens/frames/fiqh.
import { Redirect } from 'expo-router';

import { useFiqhStatusStore } from '@/features/fiqh/status/store';
import { FiqhAskScreen } from '@/features/fiqh/screens/FiqhAskScreen';

/** The «اسأل» tab (ADR 0107). Redirects home when the assistant is off. */
export default function FiqhRoute() {
  if (!useFiqhStatusStore((s) => s.enabled)) {
    return <Redirect href="/(main)/(home)" />;
  }
  return <FiqhAskScreen />;
}
