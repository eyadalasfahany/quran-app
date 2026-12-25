import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { useTheme } from '@/core/theme';

import { UiText } from './UiText';
import { useCentredSelection } from './useCentredSelection';

/** Segment min-height on the frames (screens/: min-height 40px). */
export const SEGMENT_MIN_HEIGHT = 40;
/** Top and bottom hit slop, so the hit area is 40 + 2 × 2 = 44 pt. */
export const SEGMENT_HIT_SLOP = 2;
/** Gap between a segment's leading glyph and its label (frame: gap 6px). */
export const SEGMENT_GAP = 6;

export type SegmentedOption<K extends string> = {
  key: K;
  label: string;
  leading?: ReactNode;
  /** A disabled option draws dimmed and never fires onChange (the My Quran «ختمة» tab before step 3). */
  disabled?: boolean;
};

export function SegmentedControl<K extends string>({
  options,
  value,
  onChange,
  label,
  testID,
  scrollable = false,
  bleed = 0,
}: {
  options: readonly SegmentedOption<K>[];
  /** null = nothing selected yet (the zakat madhhab picker before the first choice). */
  value: K | null;
  onChange: (key: K) => void;
  label?: string;
  testID?: string;
  /** Segments keep their width and the track scrolls sideways (the zakat picker's five options on a compact window). */
  scrollable?: boolean;
  /** With `scrollable`: the screen's gutter, so the track scrolls to the window's edges and is not cut beside them. */
  bleed?: number;
}) {
  const theme = useTheme();
  // In the dark theme fillSecondary and segmentSelected are one colour, so the selected segment vanished. The darker
  // track (Figma «Index 3 · Dark») and a brand edge make it stand out on every surface.
  const dark = theme.name === 'dark';
  // Used by the scrollable track only. With nothing selected it shows the first segment.
  const { onItemLayout, scrollProps } = useCentredSelection(
    Math.max(0, options.findIndex((option) => option.key === value)),
    bleed,
  );

  const select = (key: K) => {
    if (key === value) {
      return;
    }
    void Haptics.selectionAsync().catch(() => undefined);
    onChange(key);
  };

  const track = (
    <View
      accessibilityLabel={label}
      accessibilityRole="tablist"
      style={{
        backgroundColor: dark ? theme.colors.surfaceRaised : theme.colors.fillSecondary,
        borderRadius: theme.radius.pill,
        flexDirection: 'row',
        gap: theme.space[1],
        padding: theme.space[1],
      }}
      testID={testID}
    >
      {options.map((option, index) => {
        const selected = option.key === value;
        const disabled = option.disabled ?? false;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="tab"
            accessibilityState={disabled ? { disabled, selected } : { selected }}
            disabled={disabled || undefined}
            hitSlop={{ bottom: SEGMENT_HIT_SLOP, top: SEGMENT_HIT_SLOP }}
            onLayout={scrollable ? onItemLayout(index) : undefined}
            onPress={() => (disabled ? undefined : select(option.key))}
            style={({ pressed }) => ({
              alignItems: 'center',
              backgroundColor: selected
                ? theme.colors.segmentSelected
                : pressed && !disabled
                  ? theme.colors.glassSelected
                  : 'transparent',
              borderColor: selected && dark ? theme.colors.brand : 'transparent',
              borderRadius: theme.radius.pill,
              borderWidth: dark ? 1 : 0,
              boxShadow: selected ? theme.shadows.card : undefined,
              flex: scrollable ? undefined : 1,
              flexDirection: 'row',
              gap: SEGMENT_GAP,
              justifyContent: 'center',
              minHeight: SEGMENT_MIN_HEIGHT,
              opacity: disabled ? theme.opacity.disabled : 1,
              paddingHorizontal: scrollable ? theme.space[4] : theme.space[2],
            })}
            testID={testID ? `${testID}-${option.key}` : undefined}
          >
            {option.leading}
            {/* Labels never break mid-word; they shrink a little instead ("Bookmarks" in English). */}
            <UiText
              adjustsFontSizeToFit
              align="center"
              minimumFontScale={0.75}
              numberOfLines={1}
              tone={selected ? 'brand' : 'muted'}
              variant="subhead"
              weight={selected ? 600 : 500}
            >
              {option.label}
            </UiText>
          </Pressable>
        );
      })}
    </View>
  );

  if (!scrollable) {
    return track;
  }
  return (
    <ScrollView
      contentContainerStyle={{ flexGrow: 1, paddingHorizontal: bleed }}
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -bleed }}
      testID={testID ? `${testID}-scroll` : undefined}
      {...scrollProps}
    >
      {track}
    </ScrollView>
  );
}
