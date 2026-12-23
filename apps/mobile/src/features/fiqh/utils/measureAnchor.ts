// Measures a view's place in the window, for a menu that opens under it (FiqhModeMenu).
import type { ComponentRef } from 'react';
import type { View } from 'react-native';

import type { FiqhMenuAnchor } from '../components/FiqhModeMenu';

/** Calls `onMeasured` with the view's window frame; nothing happens when the view is not mounted. */
export function measureAnchor(view: ComponentRef<typeof View> | null, onMeasured: (anchor: FiqhMenuAnchor) => void): void {
  view?.measureInWindow((x, y, width, height) => onMeasured({ x, y, width, height }));
}
