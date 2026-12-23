import { useState, type ComponentProps } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { useTheme } from '@/core/theme';
import { QuranText } from '@/shared/ui';
import { quranGlyphWords } from '@/shared/ui/quran-glyphs';

import { useRecitedMotion } from '../recited-motion';
import { splitRecitedText } from '../recited-text';
import { useQuranFontProvider } from '../tajweed/quran-font-provider';
import type { TajweedRun } from '../tajweed/tajweed-runs';
import { clampToWidth, pillRect, recitedTokenIndex, tokenRects, tokensOf, type PillLine } from '../word-pill';
import { RecitedWordPill } from './RecitedWordPill';
import { RecitedWords } from './RecitedWords';
import { SkiaQuranText } from './SkiaQuranText';

export { splitRecitedText, type TextPiece } from '../recited-text';

type QuranTextProps = ComponentProps<typeof QuranText>;
type TextLayoutHandler = NonNullable<QuranTextProps['onTextLayout']>;

/**
 * An ayah's Quran text with the recited word marked. `wordMotion` 'span' (Mushaf, the default) marks the word with a
 * background span. 'pill' (Reading and Focus, ADR 0039) draws a pill behind the word from measured word positions, so
 * it can slide between words; the Quran text is still one QuranText, unchanged. Until the positions are measured the
 * span marking stands in.
 *
 * `tajweed` (ADR 0121) colours the rule runs of the ayah; the recited word keeps its own ink. The hidden width probes
 * stay plain: colour never changes a word's width.
 */
export function RecitedQuranText({
  text,
  activeWord,
  wordMotion = 'span',
  tajweed = null,
  ref,
  ...props
}: Omit<QuranTextProps, 'children'> & {
  text: string;
  activeWord: number | null;
  wordMotion?: 'span' | 'pill';
  tajweed?: TajweedRun[] | null;
}) {
  const theme = useTheme();
  const { onTextLayout, style, ...rest } = props;
  const pillMode = wordMotion === 'pill' && activeWord !== null;
  const variant = props.variant;
  const fontScale = props.fontScale ?? 1;
  const key = `${variant}|${fontScale}|${text}`;

  const pieces = splitRecitedText(text, activeWord ?? 0);
  const tokens = tokensOf(pieces);
  // The probes measure the drawn words (ADR 0142), with the context of the whole ayah across the spaces.
  const drawnTokens = quranGlyphWords(tokens.map((item) => item.text));
  const index = recitedTokenIndex(pieces);

  const [layoutState, setLayoutState] = useState<{ key: string; lines: PillLine[] } | null>(null);
  const [widthState, setWidthState] = useState<{ key: string; widths: (number | undefined)[] }>({ key: '', widths: [] });
  const [containerWidth, setContainerWidth] = useState(0);
  // A coloured ayah is drawn by Skia once the font is loaded (Part C of the tajweed plan). Null until then.
  const provider = useQuranFontProvider();

  const lines = layoutState !== null && layoutState.key === key ? layoutState.lines : [];
  const widths = widthState.key === key ? widthState.widths : [];
  const widthsKnown = tokens.length > 0 && tokens.every((_, position) => widths[position] !== undefined);

  const rects = tokenRects(tokens, widths, lines);
  const token = index >= 0 ? (rects[index] ?? null) : null;
  const line = token === null ? undefined : lines[token.line];
  const pillBox =
    token !== null && line !== undefined
      ? clampToWidth(pillRect(token, line, theme.space[1], theme.space[1] / 2), containerWidth)
      : null;

  const recitedKey = `${key}|${index}`;
  const { arrived, move, onArrive } = useRecitedMotion(key, recitedKey, token);

  // A riwayah's own text (ADR 0100) is drawn as stored, in its face: the recited word and the tajweed colours are Hafs-only.
  if (props.face !== undefined) {
    return (
      <QuranText {...props} ref={ref}>
        {text}
      </QuranText>
    );
  }

  // Coloured ayahs go through Skia on both platforms, so Android's nested spans never break the joins (Part C). It is
  // chosen after every hook, so the hooks run in the same order whichever way the ayah is drawn.
  if (tajweed !== null && tajweed.length > 0 && provider !== null) {
    return (
      <SkiaQuranText
        accessibilityHint={props.accessibilityHint}
        accessibilityLabel={props.accessibilityLabel}
        accessibilityRole={props.accessibilityRole}
        activeWord={activeWord}
        align={props.align}
        fontScale={fontScale}
        provider={provider}
        ref={ref}
        onTextLayout={props.onTextLayout}
        style={style}
        tajweed={tajweed}
        testID={props.testID}
        text={text}
        variant={variant}
        wordMotion={wordMotion}
      />
    );
  }

  if (!pillMode) {
    if (activeWord === null) {
      if (tajweed === null || tajweed.length === 0) {
        return (
          <QuranText {...props} ref={ref}>
            {text}
          </QuranText>
        );
      }
      // activeWord 0 marks nothing: the whole ayah is drawn, coloured by its tajweed runs.
      return (
        <QuranText {...props} ref={ref}>
          <RecitedWords activeWord={0} tajweed={tajweed} testID={props.testID} text={text} />
        </QuranText>
      );
    }
    return (
      <QuranText {...props} ref={ref}>
        <RecitedWords activeWord={activeWord} tajweed={tajweed} testID={props.testID} text={text} />
      </QuranText>
    );
  }

  const handleTextLayout: TextLayoutHandler = (event) => {
    setLayoutState({ key, lines: [...event.nativeEvent.lines] });
    onTextLayout?.(event);
  };

  const onProbeLayout = (position: number, width: number) => {
    setWidthState((current) => {
      const base = current.key === key ? current.widths : [];
      if (base[position] === width) {
        return current;
      }
      const next = [...base];
      next[position] = width;
      return { key, widths: next };
    });
  };

  const { backgroundColor, ...textStyle } = StyleSheet.flatten(style) ?? {};

  return (
    <View
      onLayout={(event: LayoutChangeEvent) => setContainerWidth(event.nativeEvent.layout.width)}
      style={{ backgroundColor }}
    >
      {pillBox === null ? null : (
        <RecitedWordPill
          containerWidth={containerWidth}
          move={move}
          onArrive={onArrive}
          rect={pillBox}
          testID={props.testID ? `${props.testID}-pill` : undefined}
        />
      )}
      <QuranText {...rest} onTextLayout={handleTextLayout} ref={ref} style={textStyle}>
        <RecitedWords
          activeWord={activeWord ?? 0}
          colored={arrived}
          marking={pillBox === null ? 'span' : 'color'}
          tajweed={tajweed}
          testID={props.testID}
          text={text}
        />
      </QuranText>
      {widthsKnown ? null : (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          style={{ alignItems: 'flex-start', opacity: 0, position: 'absolute', start: 0, top: 0, width: 4096 }}
        >
          {tokens.map((item, position) => (
            <QuranText
              fontScale={fontScale}
              key={position}
              prepared
              onLayout={(event: LayoutChangeEvent) => onProbeLayout(position, event.nativeEvent.layout.width)}
              testID={props.testID ? `${props.testID}-probe-${position}` : undefined}
              variant={variant}
            >
              {drawnTokens[position] ?? item.text}
            </QuranText>
          ))}
        </View>
      )}
    </View>
  );
}
