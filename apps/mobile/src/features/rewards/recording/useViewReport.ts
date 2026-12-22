import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';

/** A view counts once it has been on screen this long. */
export const VIEW_REPORT_DELAY_MS = 3_000;

/**
 * Calls `report` once `key` has stayed on screen for 3 s. A change of key, or the screen losing focus, cancels the wait,
 * so a view shorter than 3 s counts nothing. A null key counts nothing.
 */
export function useViewReport(key: string | null, report: () => void): void {
  const reportRef = useRef(report);
  useEffect(() => {
    reportRef.current = report;
  });

  useFocusEffect(
    useCallback(() => {
      if (key === null) {
        return undefined;
      }
      const timer = setTimeout(() => reportRef.current(), VIEW_REPORT_DELAY_MS);
      return () => clearTimeout(timer);
    }, [key]),
  );
}
