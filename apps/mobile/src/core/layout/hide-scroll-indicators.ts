import { FlatList, SectionList } from 'react-native';

/**
 * Scroll views never draw an indicator — the frames have none, and the user asked they stay gone. Spread this on every
 * ScrollView and FlashList: both are function components, and React 19 ignores defaultProps on those.
 *
 * `scrollsToTop` is off too: on an iPad and a landscape phone the header buttons lie in the strip at the top edge where iOS
 * reads a tap as «scroll to top», so a back press also sent the page behind it to its top.
 */
export const HIDDEN_SCROLL_INDICATORS = {
  showsHorizontalScrollIndicator: false,
  showsVerticalScrollIndicator: false,
  scrollsToTop: false,
} as const;

/** React Native's typings dropped `defaultProps`; React still honours it on these two class components. */
export type WithDefaultProps = { defaultProps?: Record<string, unknown> | null };

function hideOn(component: unknown) {
  const target = component as WithDefaultProps;
  target.defaultProps = { ...target.defaultProps, ...HIDDEN_SCROLL_INDICATORS };
}

hideOn(FlatList);
hideOn(SectionList);
