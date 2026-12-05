// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { Redirect } from 'expo-router';

import { isFiqhPreviewEnabled } from '@/core/dev/fiqh-preview';
import { FiqhAskScreen } from '@/features/fiqh/screens/FiqhAskScreen';

/** The «اسأل» tab (ADR 0106). Outside a development build the route sends the visitor home. */
export default function FiqhRoute() {
  if (!isFiqhPreviewEnabled()) {
    return <Redirect href="/(main)/(home)" />;
  }
  return <FiqhAskScreen />;
}
