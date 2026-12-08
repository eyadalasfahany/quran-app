// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Text } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { REVEAL_STEP_MS } from '@/core/theme/motion';
import { arabicTextDirection, UiText, useContrastColors } from '@/shared/ui';

import type { FiqhQuoteLink as LinkPayload } from '../api/fiqh-api';
import { quoteRuns } from '../utils/quoteRuns';
import type { TextLink } from '../utils/quoteLinks';

import { FiqhQuoteLink } from './FiqhQuoteLink';

/**
 * End offsets of the word chunks of `text`. Each chunk is a word with the whitespace after it (or a leading run of
 * whitespace). Every character of `text` belongs to exactly one chunk, so the last offset is `text.length`.
 */
// At most this many steps per text (about 1.2 s at REVEAL_STEP_MS): a long quote reveals several words per step
// (developer, 6 Dec 2026: «the response is too long and I keep waiting for it to finish»).
export const REVEAL_MAX_STEPS = 36;

export function revealChunkEnds(text: string): number[] {
  const chunks = text.match(/\S+\s*|\s+/g) ?? [];
  const wordsPerStep = Math.max(1, Math.ceil(chunks.length / REVEAL_MAX_STEPS));
  const ends: number[] = [];
  let offset = 0;
  chunks.forEach((chunk, index) => {
    offset += chunk.length;
    if ((index + 1) % wordsPerStep === 0 || index === chunks.length - 1) {
      ends.push(offset);
    }
  });
  return ends;
}

/**
 * Shows `text` word by word, one step every REVEAL_STEP_MS. It reveals text the device already holds in full; the
 * characters shown at the end equal `text` exactly (diacritics and «» included). The full text is the accessible label
 * from the first frame, so a screen reader never reads a partial text. Reduce Motion, or `animate` false, shows the whole
 * text at once. `onDone` is called once, when the last word is shown (or at once when nothing animates).
 *
 * `focus` (ADR 0110) is the part of `text` that answers the question, as UTF-16 offsets into `text` (end exclusive). The
 * text before and after it is drawn in the muted ink, the focus part in the normal ink. Without a focus the text is one
 * run, as before. The accessible label is always the whole text.
 *
 * `links` (ADR 0113) are the linked runs, underlined; a tap calls `onOpenLink` with the link's payload. A link that
 * crosses the focus edge is two runs that open the same target. No links, or none given, is the plain text.
 */
export function FiqhRevealText({
  text,
  onDone,
  animate = true,
  focus,
  links,
  onOpenLink,
  testID,
}: {
  text: string;
  onDone?: () => void;
  animate?: boolean;
  focus?: { start: number; end: number } | null;
  /** Links inside `text` (UTF-16 offsets, from `textLinks`); none shows the plain text (ADR 0113). */
  links?: readonly TextLink[];
  onOpenLink?: (link: LinkPayload) => void;
  testID?: string;
}) {
  const reduceMotion = useReducedMotion() ?? false;
  const colors = useContrastColors();
  const skip = !animate || reduceMotion;
  const ends = useMemo(() => revealChunkEnds(text), [text]);
  const [count, setCount] = useState(0);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  });

  useEffect(() => {
    if (skip || count >= ends.length) {
      onDoneRef.current?.();
      return undefined;
    }
    const timer = setTimeout(() => {
      setCount((previous) => previous + 1);
    }, REVEAL_STEP_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [count, ends.length, skip]);

  const shownEnd = skip ? text.length : (ends[Math.min(count, ends.length) - 1] ?? 0);

  // Runs cut the text at every focus and link edge. Each run is sliced by the shown end, so the focus part and the links
  // reveal with the words before and after them. Without a focus or links the text is one plain run, as before.
  const runs = focus || (links !== undefined && links.length > 0) ? quoteRuns(text, focus ?? null, links ?? []) : null;

  return (
    <UiText
      accessibilityLabel={text}
      accessibilityRole="text"
      style={[arabicTextDirection, { fontSize: 16, lineHeight: 26 }]}
      testID={testID}
      variant="body"
    >
      {runs
        ? runs.map((run, index) => {
            const value = run.start < shownEnd ? text.slice(run.start, Math.min(run.end, shownEnd)) : '';
            // Focus colouring: the text outside the focus is muted, the focus part is ink (ADR 0110). A link keeps it.
            const color = focus && !run.inFocus ? colors.inkMuted : colors.ink;
            // An unrevealed link is empty and not pressable: it stays a plain Text until its first word shows.
            if (run.link !== null && value !== '') {
              const link = run.link;
              return (
                <FiqhQuoteLink
                  key={index}
                  color={color}
                  label={link.label}
                  onPress={() => onOpenLink?.(link.link)}
                  text={value}
                />
              );
            }
            // Plain Text, not UiText: a nested UiText would reapply its own size and line height.
            return (
              <Text key={index} style={{ color }}>
                {value}
              </Text>
            );
          })
        : text.slice(0, shownEnd)}
    </UiText>
  );
}
