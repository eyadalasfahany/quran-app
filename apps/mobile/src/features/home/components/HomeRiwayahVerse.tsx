import type { ReactNode } from 'react';

import type { SvgMushafKey } from '@/core/mushaf-pack';
import { useRiwayahVerse, type ShownRiwayahVerse } from '@/features/reader/riwayah-verse';

import { useAfterFirstFrame } from '../hooks/useAfterFirstFrame';

/**
 * Hands a Home card the chosen riwayah's version of a Hafs verse, or null for Hafs (ADR 0100). Hafs, and the first render,
 * give null without reading anything: the pack is opened only after the first frame, and only when the chosen riwayah is
 * not Hafs. A card keeps its Hafs layout when the riwayah is null.
 */
export function HomeRiwayahVerse({
  surah,
  ayah,
  shown,
  children,
}: {
  surah: number;
  ayah: number;
  shown: SvgMushafKey;
  children: (verse: ShownRiwayahVerse | null) => ReactNode;
}) {
  const ready = useAfterFirstFrame();
  if (!ready || shown === 'hafs') {
    return <>{children(null)}</>;
  }
  return <RiwayahVerseOf ayah={ayah} shown={shown} surah={surah}>{children}</RiwayahVerseOf>;
}

// Its own component, so the riwayah's hook runs only when the riwayah is shown and the first frame is drawn.
function RiwayahVerseOf({
  surah,
  ayah,
  shown,
  children,
}: {
  surah: number;
  ayah: number;
  shown: SvgMushafKey;
  children: (verse: ShownRiwayahVerse | null) => ReactNode;
}) {
  const verse = useRiwayahVerse(surah, ayah, shown);
  return <>{children(verse)}</>;
}
