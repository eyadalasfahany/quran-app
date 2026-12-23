import { useCallback, useEffect, useRef, useState } from 'react';

import { useOnline } from '@/core/network/useOnline';
import { runDeviceContentSync } from '@/core/sync';

import { useQuizReady } from './useQuizReady';

export type QuizDownload = {
  status: 'ready' | 'downloading' | 'offline' | 'failed';
  retry: () => void;
};

/**
 * The quiz pack's download, for the quiz home. The pack arrives with the content sync at launch; if it is not there yet,
 * this starts the sync by itself, on Wi-Fi or mobile data, when the screen opens and when the connection comes back.
 */
export function useQuizDownload(): QuizDownload {
  const ready = useQuizReady();
  const online = useOnline();
  const [finished, setFinished] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const retry = useCallback(() => {
    // A failure shows as `failed`: the pack is still missing once the run ends.
    Promise.resolve()
      .then(() => {
        setFinished(false);
        return runDeviceContentSync();
      })
      .catch(() => undefined)
      .finally(() => {
        if (mounted.current) {
          setFinished(true);
        }
      });
  }, []);

  useEffect(() => {
    if (!ready && online) {
      retry();
    }
  }, [ready, online, retry]);

  if (ready) {
    return { status: 'ready', retry };
  }
  if (!online) {
    return { status: 'offline', retry };
  }
  return { status: finished ? 'failed' : 'downloading', retry };
}
