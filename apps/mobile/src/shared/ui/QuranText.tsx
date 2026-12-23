import type { QuranTypeToken } from '@quran/design-tokens';
import type { Ref } from 'react';
import { Text, type HostInstance, type StyleProp, type TextProps, type TextStyle } from 'react-native';

import { quranGlyphChildren, plainQuranText } from './quran-glyph-children';
import { quranMarkRoom, quranText } from './textStyles';
import { textToneColor, type TextTone } from './UiText';
import { useContrastColors } from './useContrastColors';

// Every Quran string, drawn in the Hafs font (ADR 0142) through the glyph map. The stored text is never changed: a
// drawn text that differs from it gets the stored text as its accessibility label, so screen readers read the stored
// spelling. It follows the reader's 80–160% setting, never the system text size, and is never truncated.
export function QuranText({
  variant,
  fontScale = 1,
  tone = 'ink',
  align = 'start',
  style,
  children,
  prepared = false,
  accessibilityLabel,
  ...rest
}: {
  // children already hold glyph text (quranGlyphWords): the map is not applied again. Such a caller gives its own label.
  prepared?: boolean;
  variant: QuranTypeToken;
  fontScale?: number;
  tone?: TextTone;
  // 'start' is the physical right: Quran text runs right to left in every locale. 'justify' runs each
  // full line from edge to edge; a paragraph's last line keeps to the start.
  align?: 'start' | 'center' | 'justify';
  style?: StyleProp<TextStyle>;
  /** The host Text, for measuring the recited word's line (useWordFollow). */
  ref?: Ref<HostInstance>;
} & Omit<TextProps, 'style' | 'allowFontScaling' | 'numberOfLines' | 'ellipsizeMode'>) {
  const colors = useContrastColors();
  const base = quranText(variant, fontScale);
  const drawn = prepared ? children : quranGlyphChildren(children);
  const stored = prepared ? null : plainQuranText(children);
  const label = accessibilityLabel ?? (stored !== null && stored !== plainQuranText(drawn) ? stored : undefined);
  return (
    <Text
      {...rest}
      accessibilityLabel={label}
      allowFontScaling={false}
      style={[
        base,
        quranMarkRoom(typeof base.fontSize === 'number' ? base.fontSize : 0),
        { color: textToneColor(colors, tone) },
        align === 'start' ? null : { textAlign: align },
        style,
      ]}
    >
      {drawn}
    </Text>
  );
}
