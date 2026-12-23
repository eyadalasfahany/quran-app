import { useEffect, useState } from 'react';

import { ensureRiwayahFont, isRiwayahFontLoaded } from './riwayah-font';
import { isRiwayahTextDownloadRunning, useRiwayahTextDownloadStore } from './riwayah-text-download';
import { getInstalledRiwayahText } from './installed-store';
import { openRiwayahText } from './open-pack';
import type { RiwayahTextReader } from './RiwayahTextReader';
import { RIWAYAH_TEXT_FAMILY, type RiwayahTextKey } from './types';

/** `loading`: the pack is open and its font is being registered, a moment after the first open of a session. */
export type RiwayahTextStatus = 'ready' | 'loading' | 'downloading' | 'missing';

export type RiwayahTextState = {
  /** `ready` only when the pack is open and its font is loaded. Anything else means Hafs is drawn (ADR 0100). */
  status: RiwayahTextStatus;
  reader: RiwayahTextReader | null;
  /**
   * The open pack, whatever its font's state: its ayah numbers and links to Hafs need no font, so a page never reads a
   * riwayah number as a Hafs one while the font loads. Null only when no pack opens.
   */
  numbering: RiwayahTextReader | null;
  /** The expo-font family of the riwayah's text, when ready. */
  fontFamily: string | null;
};

/**
 * The state of one riwayah's text for the UI. Ready once the installed pack is open and its font is loaded; until then the
 * caller shows Hafs with a note. A null key (Hafs, or no riwayah) reads nothing and opens nothing: status `missing`.
 * Never throws.
 */
export function useRiwayahText(key: RiwayahTextKey | null): RiwayahTextState {
  // Re-reads when a pack lands or is removed, and when a download starts or ends.
  useRiwayahTextDownloadStore((state) => state.revision);
  const record = key === null ? null : getInstalledRiwayahText(key);
  const version = record?.version ?? null;
  const reader = key === null || version === null ? null : openRiwayahText(key);
  const [fontResult, setFontResult] = useState<{ id: string; loaded: boolean } | null>(null);

  // A font is loaded only for a pack that opened: a damaged pack draws Hafs and loads nothing.
  const readerOpen = reader !== null;
  useEffect(() => {
    if (key === null || version === null || !readerOpen) {
      return;
    }
    let active = true;
    void ensureRiwayahFont(key, version).then((loaded) => {
      if (active) {
        setFontResult({ id: `${key}:${version}`, loaded });
      }
    });
    return () => {
      active = false;
    };
  }, [key, readerOpen, version]);

  if (key !== null && reader !== null) {
    const result = fontResult !== null && fontResult.id === `${key}:${version}` ? fontResult.loaded : null;
    // Once registered, the font is there for every later screen of the session: the first render already draws it.
    if (result === true || isRiwayahFontLoaded(key)) {
      return { status: 'ready', reader, numbering: reader, fontFamily: RIWAYAH_TEXT_FAMILY[key] };
    }
    return { status: result === null ? 'loading' : 'missing', reader: null, numbering: reader, fontFamily: null };
  }
  return {
    status: key !== null && isRiwayahTextDownloadRunning(key) ? 'downloading' : 'missing',
    reader: null,
    numbering: null,
    fontFamily: null,
  };
}
