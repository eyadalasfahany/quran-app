import { useEffect, useState } from 'react';

/**
 * False on the first render, true once the first frame is drawn. Home reads a riwayah's text pack after it, so the first
 * render never waits for the pack to open (ADR 0100).
 */
export function useAfterFirstFrame(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const handle = setTimeout(() => setReady(true), 0);
    return () => clearTimeout(handle);
  }, []);
  return ready;
}
