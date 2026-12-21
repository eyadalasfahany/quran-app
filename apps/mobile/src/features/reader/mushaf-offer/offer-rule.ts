import { isSvgMushafKey, type SvgMushafKey } from '@/core/mushaf-pack';

import { PICKABLE_MUSHAF_KEYS } from '../mushafs';

/** A riwayah the reader offers to download: a pickable non-Hafs key, or null (Hafs, al-Duri, unknown, absent). */
export function offerableRiwayah(value: string | null | undefined): SvgMushafKey | null {
  if (value === null || value === undefined || !isSvgMushafKey(value) || value === 'hafs') {
    return null;
  }
  return (PICKABLE_MUSHAF_KEYS as readonly string[]).includes(value) ? value : null;
}

/**
 * Whether to offer a riwayah's mushaf when its reciter is chosen (ADR 0090, plan N5). Only an offerable riwayah that is
 * neither installed, downloading nor declined this session is offered.
 */
export function shouldOfferMushaf(input: {
  riwayahKey: string | null;
  installed: boolean;
  running: boolean;
  declined: boolean;
}): boolean {
  return offerableRiwayah(input.riwayahKey) !== null && !input.installed && !input.running && !input.declined;
}
