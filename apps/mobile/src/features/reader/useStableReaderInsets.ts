import { useContext, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { SafeAreaFrameContext, SafeAreaInsetsContext } from 'react-native-safe-area-context';

type Seen = { width: number; height: number; top: number; bottom: number };

/**
 * The largest top and bottom safe-area insets seen at the current size. Mushaf's hidden controls hide the status bar
 * (and Android's navigation bar), which drops the live insets on some windows; the page reads these so it never moves
 * when the controls show or hide (ADR 0104 item 2). A new size (rotation, split view, resize) starts from the live insets.
 * The size is the safe-area frame, which the provider sets in the same update as the insets, so a rotation never
 * carries the old orientation's insets over; the window size stands in without a provider.
 * shortcut: after a rotation with the controls hidden, the first show can still raise the inset once; fine until a
 * device shows it.
 */
export function useStableReaderInsets(): { top: number; bottom: number } {
  const live = useContext(SafeAreaInsetsContext) ?? { bottom: 0, left: 0, right: 0, top: 0 };
  const frame = useContext(SafeAreaFrameContext);
  const window = useWindowDimensions();
  const width = frame?.width ?? window.width;
  const height = frame?.height ?? window.height;
  const [seen, setSeen] = useState<Seen>({ bottom: live.bottom, height, top: live.top, width });

  const sameSize = seen.width === width && seen.height === height;
  const top = sameSize ? Math.max(seen.top, live.top) : live.top;
  const bottom = sameSize ? Math.max(seen.bottom, live.bottom) : live.bottom;
  if (!sameSize || top !== seen.top || bottom !== seen.bottom) {
    setSeen({ bottom, height, top, width });
  }
  return { bottom, top };
}
