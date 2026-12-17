import {
  Canvas,
  type CanvasRef,
  Paragraph,
  Skia,
  TextAlign,
  TextDirection,
  type SkParagraph,
  type SkTypefaceFontProvider,
} from '@shopify/react-native-skia';
import { duration, type QuranTypeToken } from '@quran/design-tokens';
import { useEffect, useMemo, useRef, useState, type ComponentProps, type Ref } from 'react';
import {
  StyleSheet,
  View,
  type AccessibilityRole,
  type HostInstance,
  type LayoutChangeEvent,
  type StyleProp,
  type TextStyle,
} from 'react-native';

import { quranFontFamily, useTheme } from '@/core/theme';
import { QuranText, quranText, textToneColor, useContrastColors } from '@/shared/ui';
import { QURAN_MARK_OVERHANG_EM } from '@/shared/ui/textStyles';

import { useRecitedMotion } from '../recited-motion';
import { paragraphSpans, recitedRange, type ParagraphSpan, type RecitedStyle } from '../tajweed/tajweed-paragraph';
import type { TajweedRun } from '../tajweed/tajweed-runs';
import { clampToWidth, pillRect, type PillLine, type TokenRect } from '../word-pill';
import { RecitedWordPill } from './RecitedWordPill';

// The line shape React Native reports from onTextLayout (the fields useWordFollow and the pill read).
export type SkiaLayoutLine = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  ascender: number;
  descender: number;
  capHeight: number;
  xHeight: number;
};
type TextLayoutHandler = NonNullable<ComponentProps<typeof QuranText>['onTextLayout']>;

export type SkiaQuranTextProps = {
  text: string;
  /** The recited word, 1-based among the words; null marks nothing. */
  activeWord: number | null;
  tajweed: readonly TajweedRun[];
  variant: QuranTypeToken;
  fontScale?: number;
  align?: 'start' | 'center' | 'justify';
  /** 'pill' (Reading and Focus) draws the sliding pill behind the recited word; 'span' draws the wash behind it. */
  wordMotion?: 'span' | 'pill';
  /** Only backgroundColor is used, as in RecitedQuranText's pill branch. */
  style?: StyleProp<TextStyle>;
  /** The loaded Amiri Quran provider (quran-font-provider). */
  provider: SkTypefaceFontProvider;
  accessibilityLabel?: string;
  accessibilityRole?: AccessibilityRole;
  accessibilityHint?: string;
  testID?: string;
  /** The measured host (useWordFollow): the wrapping View. */
  ref?: Ref<HostInstance>;
  onTextLayout?: TextLayoutHandler;
};

const TEXT_ALIGN = { center: TextAlign.Center, justify: TextAlign.Justify, start: TextAlign.Right } as const;

// The paragraph's lines in React Native's shape. `text` is the line's own text: useWordFollow counts offsets in it.
function layoutLines(paragraph: SkParagraph, text: string): SkiaLayoutLine[] {
  return paragraph.getLineMetrics().map((line) => ({
    ascender: line.ascent,
    capHeight: 0,
    descender: line.descent,
    height: line.height,
    text: text.slice(line.startIndex, line.endIndex),
    width: line.width,
    x: line.left,
    xHeight: 0,
    y: line.baseline - line.ascent,
  }));
}

// The recited word's box: the union of the rects Skia returns for its range, on the line it starts on.
function wordGeometry(paragraph: SkParagraph, start: number, end: number): { token: TokenRect; line: PillLine } | null {
  const rects = paragraph.getRectsForRange(start, end);
  if (rects.length === 0) {
    return null;
  }
  const left = Math.min(...rects.map((rect) => rect.x));
  const right = Math.max(...rects.map((rect) => rect.x + rect.width));
  const metrics = paragraph.getLineMetrics();
  const lineIndex = metrics.findIndex((line) => line.startIndex <= start && start < line.endIndex);
  const found = metrics[lineIndex];
  if (found === undefined) {
    return null;
  }
  const line: PillLine = {
    ascender: found.ascent,
    descender: found.descent,
    height: found.height,
    text: '',
    width: found.width,
    x: found.left,
    y: found.baseline - found.ascent,
  };
  return { line, token: { height: line.height, line: lineIndex, width: right - left, x: left, y: line.y } };
}

function buildParagraph(
  provider: SkTypefaceFontProvider,
  spans: readonly ParagraphSpan[],
  width: number,
  fontSize: number,
  lineHeight: number,
  align: 'start' | 'center' | 'justify',
): SkParagraph {
  const builder = Skia.ParagraphBuilder.Make({ textAlign: TEXT_ALIGN[align], textDirection: TextDirection.RTL }, provider);
  for (const span of spans) {
    builder.pushStyle({
      color: Skia.Color(span.color),
      fontFamilies: [quranFontFamily],
      fontSize,
      heightMultiplier: lineHeight / fontSize,
      ...(span.background === null ? {} : { backgroundColor: Skia.Color(span.background) }),
    });
    builder.addText(span.text);
    builder.pop();
  }
  const paragraph = builder.build();
  paragraph.layout(width);
  return paragraph;
}

/**
 * A coloured ayah drawn by a Skia paragraph (Part C of the tajweed plan). Skia shapes the whole ayah in one paragraph,
 * so the Arabic joins hold where the colour changes (React Native's nested Text does not on Android). The layout matches
 * QuranText: the same font, size, line height and alignment, the row's width, and the room under the last line for deep
 * marks. The Canvas is hidden from screen readers; the wrapping View carries the label.
 *
 * In pill mode the word's box comes from a layout paragraph (colour does not change the layout), and the drawn paragraph
 * takes the recited colour once the pill has arrived. Until the box is known the span wash stands in.
 */
export function SkiaQuranText({
  text,
  activeWord,
  tajweed,
  variant,
  fontScale = 1,
  align = 'start',
  wordMotion = 'span',
  style,
  provider,
  accessibilityLabel,
  accessibilityRole,
  accessibilityHint,
  testID,
  ref,
  onTextLayout,
}: SkiaQuranTextProps) {
  const theme = useTheme();
  const colors = useContrastColors();
  const ink = textToneColor(colors, 'ink');
  const onBrand = colors.onBrandSurface;
  const brandSurface = colors.brandSurface;
  const palette = theme.tajweed;
  const { backgroundColor } = StyleSheet.flatten(style) ?? {};
  const base = quranText(variant, fontScale);
  const fontSize = typeof base.fontSize === 'number' ? base.fontSize : 0;
  const lineHeight = typeof base.lineHeight === 'number' ? base.lineHeight : fontSize;
  const [width, setWidth] = useState(0);

  const pill = wordMotion === 'pill' && activeWord !== null;
  const range = activeWord === null ? null : recitedRange(text, activeWord);
  const key = `${variant}|${fontScale}|${text}`;
  const recitedKey = `${key}|${activeWord ?? 0}`;

  // Layout only: the recited colour does not change where the glyphs sit, so this paragraph gives the word's box.
  const layoutParagraph = useMemo(() => {
    if (!pill || width <= 0 || fontSize <= 0) {
      return null;
    }
    const spans = paragraphSpans(text, activeWord ?? 0, tajweed, { background: null, colour: onBrand }, palette, ink);
    return buildParagraph(provider, spans, width, fontSize, lineHeight, align);
  }, [pill, provider, text, activeWord, tajweed, width, fontSize, lineHeight, align, palette, ink, onBrand]);

  const geometry =
    layoutParagraph !== null && range !== null ? wordGeometry(layoutParagraph, range.start, range.end) : null;
  const motion = useRecitedMotion(key, recitedKey, geometry?.token ?? null);
  const pillBox =
    geometry === null
      ? null
      : clampToWidth(pillRect(geometry.token, geometry.line, theme.space[1], theme.space[1] / 2), width);

  const hasBox = pillBox !== null;
  const arrived = motion.arrived;
  const recited = useMemo<RecitedStyle | null>(() => {
    if (activeWord === null) {
      return null;
    }
    // The span wash stands in until the pill's box is known; then the pill carries the wash and the word keeps its ink.
    if (!hasBox) {
      return { background: brandSurface, colour: onBrand };
    }
    return { background: null, colour: arrived ? onBrand : ink };
  }, [activeWord, hasBox, arrived, brandSurface, onBrand, ink]);

  const paragraph = useMemo(() => {
    if (width <= 0 || fontSize <= 0) {
      return null;
    }
    const spans = paragraphSpans(text, activeWord ?? 0, tajweed, recited, palette, ink);
    return buildParagraph(provider, spans, width, fontSize, lineHeight, align);
  }, [provider, text, activeWord, tajweed, recited, width, fontSize, lineHeight, align, palette, ink]);

  // onTextLayout gets the lines once per distinct layout, so useWordFollow sees them as React Native's Text would report.
  const lastLines = useRef('');
  useEffect(() => {
    if (paragraph === null || onTextLayout === undefined) {
      return;
    }
    const lines = layoutLines(paragraph, text);
    const json = JSON.stringify(lines);
    if (json === lastLines.current) {
      return;
    }
    lastLines.current = json;
    // React Native's event carries more fields than the lines (useWordFollow reads only nativeEvent.lines).
    onTextLayout({ nativeEvent: { lines } } as Parameters<TextLayoutHandler>[0]);
  }, [paragraph, text, onTextLayout]);

  // Ask the canvas to draw again once it is on screen, and again after a page turn's animation (Focus) has settled. A
  // canvas mounted inside an animating or recycled view can keep its first, empty frame until something else redraws
  // it (Focus showed the space but no text; Android Reading showed the text only after a scroll).
  const canvasRef = useRef<CanvasRef>(null);
  useEffect(() => {
    if (paragraph === null) {
      return;
    }
    const frame = requestAnimationFrame(() => canvasRef.current?.redraw());
    const settled = setTimeout(() => canvasRef.current?.redraw(), duration.slow + duration.standard);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settled);
    };
  }, [paragraph]);

  const canvasHeight = paragraph === null ? 0 : paragraph.getHeight() + Math.ceil(fontSize * QURAN_MARK_OVERHANG_EM);

  return (
    <View
      accessible={accessibilityLabel !== undefined}
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      ref={ref}
      // Stretch: the paragraph needs the row's width before it can draw, and a parent that centres its children (Focus)
      // would otherwise size this view to its content, which is nothing until it draws.
      style={{ alignSelf: 'stretch', backgroundColor }}
      testID={testID}
    >
      {pillBox === null ? null : (
        <RecitedWordPill
          containerWidth={width}
          move={motion.move}
          onArrive={motion.onArrive}
          rect={pillBox}
          testID={testID ? `${testID}-pill` : undefined}
        />
      )}
      {paragraph === null ? (
        // Until the paragraph is drawn, an invisible copy of the plain text gives the row its height. A list that lays
        // the row out as empty and then grows it (FlashList on Android) can leave its viewport on a blank stretch.
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ opacity: 0 }}>
          <QuranText align={align} fontScale={fontScale} testID={testID ? `${testID}-placeholder` : undefined} variant={variant}>
            {text}
          </QuranText>
        </View>
      ) : (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Canvas ref={canvasRef} style={{ height: canvasHeight, width }} testID={testID ? `${testID}-canvas` : undefined}>
            <Paragraph paragraph={paragraph} width={width} x={0} y={0} />
          </Canvas>
        </View>
      )}
    </View>
  );
}
