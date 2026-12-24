import { useIsShortWindow, useWindowClass } from '@/core/layout';
import { useTextScale } from '@/core/theme';

import type { QuestionLayout } from '../copy/timer';

/** The layout a room question is drawn in: landscape for a short window, expanded for a wide one, otherwise the phone. */
export function useRoomLayout(): { layout: QuestionLayout; fontScale: number } {
  const windowClass = useWindowClass();
  const short = useIsShortWindow();
  const fontScale = useTextScale();
  if (short) {
    return { layout: 'landscape', fontScale };
  }
  return { layout: windowClass === 'expanded' ? 'expanded' : 'phone', fontScale };
}
