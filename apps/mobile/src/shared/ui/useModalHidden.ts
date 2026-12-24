import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { useModalPresence } from '@/core/layout/open-modals';

/**
 * Calls `onHidden` when a React Native Modal is gone on Android, which has no `onDismiss`: it is gone as soon as
 * `visible` turns false. On iOS pass the returned callback to the Modal's `onDismiss`, which fires after its exit.
 * While `visible`, the modal also counts as open, so the pop-ups that open by themselves wait for it.
 */
export function useModalHidden(visible: boolean, onHidden?: () => void): (() => void) | undefined {
  useModalPresence(visible);
  const wasVisible = useRef(visible);
  useEffect(() => {
    if (wasVisible.current && !visible && Platform.OS !== 'ios') {
      onHidden?.();
    }
    wasVisible.current = visible;
  }, [onHidden, visible]);
  return onHidden;
}
