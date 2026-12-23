import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

/**
 * Calls `onHidden` when a React Native Modal is gone on Android, which has no `onDismiss`: it is gone as soon as
 * `visible` turns false. On iOS pass the returned callback to the Modal's `onDismiss`, which fires after its exit.
 */
export function useModalHidden(visible: boolean, onHidden?: () => void): (() => void) | undefined {
  const wasVisible = useRef(visible);
  useEffect(() => {
    if (wasVisible.current && !visible && Platform.OS !== 'ios') {
      onHidden?.();
    }
    wasVisible.current = visible;
  }, [onHidden, visible]);
  return onHidden;
}
