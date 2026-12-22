import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { useRef } from 'react';
import { I18nManager, Platform, Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';

import { useTheme } from '@/core/theme';

import { UiText } from './UiText';

/** Segment min-height on the frames (screens/: min-height 40px). */
export const SEGMENT_MIN_HEIGHT = 40;
/** Top and bottom hit slop, so the hit area is 40 + 2 × 2 = 44 pt. */
export const SEGMENT_HIT_SLOP = 2;
/** Gap between a segment's leading glyph and its label (frame: gap 6px). */
export const SEGMENT_GAP = 6;

/**
 * The offset that shows a right-to-left scrollable track's start (its first segment, on the right). iOS lays such a
 * track out from its far end, so the start sits at the largest offset; other platforms and fitting tracks need none.
 */
export function rtlStartOffset(contentWidth: number, viewportWidth: number, isRtl: boolean, os: string): number | null {
  if (!isRtl || os !== 'ios' || contentWidth <= viewportWidth) {
    return null;
  }
  return contentWidth - viewportWidth;
}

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
}: {
  options: readonly SegmentedOption<K>[];
  /** null = nothing selected yet (the zakat madhhab picker before the first choice). */
  value: K | null;
  onChange: (key: K) => void;
  label?: string;
  testID?: string;
  /** Segments keep their width and the track scrolls sideways (the zakat picker's five options on a compact window). */
  scrollable?: boolean;
}) {
  const theme = useTheme();
  // In the dark theme fillSecondary and segmentSelected are one colour, so the selected segment vanished. The darker
  // track (Figma «Index 3 · Dark») and a brand edge make it stand out on every surface.
  const dark = theme.name === 'dark';
  const scroller = useRef<ScrollViewInstance>(null);
  const sizes = useRef({ content: 0, viewport: 0 });

  const alignStart = () => {
    const x = rtlStartOffset(sizes.current.content, sizes.current.viewport, I18nManager.isRTL, Platform.OS);
    if (x !== null) {
      scroller.current?.scrollTo({ x, animated: false });
    }
  };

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
      {options.map((option) => {
        const selected = option.key === value;
        const disabled = option.disabled ?? false;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="tab"
            accessibilityState={disabled ? { disabled, selected } : { selected }}
            disabled={disabled || undefined}
            hitSlop={{ bottom: SEGMENT_HIT_SLOP, top: SEGMENT_HIT_SLOP }}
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
      contentContainerStyle={{ flexGrow: 1 }}
      horizontal
      keyboardShouldPersistTaps="handled"
      onContentSizeChange={(width) => {
        sizes.current.content = width;
        alignStart();
      }}
      onLayout={(event) => {
        sizes.current.viewport = event.nativeEvent.layout.width;
        alignStart();
      }}
      ref={scroller}
      showsHorizontalScrollIndicator={false}
    >
      {track}
    </ScrollView>
  );
}
