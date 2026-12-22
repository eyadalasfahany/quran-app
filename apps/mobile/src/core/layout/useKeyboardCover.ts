import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Keyboard, type HostInstance } from 'react-native';

/**
 * How much of a view the Android keyboard covers, measured in the window: 0 while it is closed, where the window shrank by
 * itself, or where an outer view already made room. Call `measure` from the view's `onLayout`, so it follows every change.
 */
export function useKeyboardCover(ref: RefObject<HostInstance | null>): { covered: number; measure: () => void } {
  const keyboardTop = useRef<number | null>(null);
  const [covered, setCovered] = useState(0);

  const measure = useCallback(() => {
    if (keyboardTop.current === null) {
      setCovered(0);
      return;
    }
    ref.current?.measureInWindow((_x, y, _width, height) => {
      // The keyboard may have closed while the measurement was on its way.
      setCovered(keyboardTop.current === null ? 0 : Math.max(0, y + height - keyboardTop.current));
    });
  }, [ref]);

  useEffect(() => {
    const subscriptions = [
      Keyboard.addListener('keyboardDidShow', (event) => {
        keyboardTop.current = event.endCoordinates.screenY;
        measure();
      }),
      Keyboard.addListener('keyboardDidHide', () => {
        keyboardTop.current = null;
        measure();
      }),
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, [measure]);

  return { covered, measure };
}
