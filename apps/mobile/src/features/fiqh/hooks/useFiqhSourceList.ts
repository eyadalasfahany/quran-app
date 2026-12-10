// The source list for the filter sheet (ADR 0114). Fetched when the sheet is first opened, then kept; a failed fetch is
// tried again the next time the sheet opens, so a list that could not be read is not lost for the session.
import { useCallback, useRef, useState } from 'react';

import { fetchSources, type FiqhSourceList } from '../api/fiqh-api';

export function useFiqhSourceList() {
  const [list, setList] = useState<FiqhSourceList | null>(null);
  const loadedRef = useRef(false);
  const loadingRef = useRef(false);

  /** Loads the list unless it is already here or on its way. Safe to call on every open. */
  const ensureLoaded = useCallback(async () => {
    if (loadedRef.current || loadingRef.current) {
      return;
    }
    loadingRef.current = true;
    const result = await fetchSources();
    loadingRef.current = false;
    if (result !== null) {
      loadedRef.current = true;
      setList(result);
    }
  }, []);

  return { list, ensureLoaded };
}
