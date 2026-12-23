// Production fiqh tab (ADR 0107), frames in screens/frames/fiqh.
import { useState } from 'react';

import { getFiqhStatus } from '@/features/fiqh/api/fiqh-api';
import { FiqhUnavailable } from '@/features/fiqh/components/FiqhUnavailable';
import { useFiqhStatusStore } from '@/features/fiqh/status/store';
import { FiqhAskScreen } from '@/features/fiqh/screens/FiqhAskScreen';

/** The «اسأل» tab (ADR 0107). When the assistant is off, it shows the unavailable state (ADR 0116), not a redirect. */
export default function FiqhRoute() {
  const enabled = useFiqhStatusStore((s) => s.enabled);
  const setEnabled = useFiqhStatusStore((s) => s.setEnabled);
  const [retrying, setRetrying] = useState(false);

  if (enabled) {
    return <FiqhAskScreen />;
  }

  const retry = async () => {
    setRetrying(true);
    try {
      const status = await getFiqhStatus();
      if (typeof status === 'boolean') {
        setEnabled(status);
      }
    } finally {
      setRetrying(false);
    }
  };

  return <FiqhUnavailable onRetry={() => void retry()} retrying={retrying} />;
}
