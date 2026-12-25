import { useTabRailSideInset } from './TabRailContext';
import { useScreenInsets } from './useScreenInsets';

/**
 * Side padding for the content of a full-bleed screen (`<Screen railInset={false} sideInsets={false}>`): its art runs
 * under the tab rail and a landscape notch, and only the content clears them.
 */
export function useSideClear(): { paddingEnd: number; paddingStart: number } {
  const { end, start } = useScreenInsets();
  return { paddingEnd: end, paddingStart: useTabRailSideInset() + start };
}
