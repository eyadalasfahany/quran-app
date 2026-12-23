import { FlatList, SectionList } from 'react-native';

/**
 * Scroll views never draw an indicator — the frames have none, and the user asked they stay gone. Spread this on every
 * ScrollView and FlashList: both are function components, and React 19 ignores defaultProps on those.
 */
export const HIDDEN_SCROLL_INDICATORS = {
  showsHorizontalScrollIndicator: false,
  showsVerticalScrollIndicator: false,
} as const;

/** React Native's typings dropped `defaultProps`; React still honours it on these two class components. */
export type WithDefaultProps = { defaultProps?: Record<string, unknown> | null };

function hideOn(component: unknown) {
  const target = component as WithDefaultProps;
  target.defaultProps = { ...target.defaultProps, ...HIDDEN_SCROLL_INDICATORS };
}

hideOn(FlatList);
hideOn(SectionList);
