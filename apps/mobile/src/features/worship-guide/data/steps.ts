import type { SourceQuoteId } from './sourceTexts';
import type { WorshipTextId } from './texts';

/**
 * The steps of the three worship guides (ADR 0126). Each step's title is interface copy,
 * `worshipGuide.<tab>.steps.<id>.title` in the locale files. `quote` names the passage from a page on binbaz.org.sa
 * (sourceTexts.ts) and is filled in for every step; `texts` names the words said in the step (texts.ts) and is
 * filled in where the step has them.
 */
export type WorshipStep = { id: string; quote: SourceQuoteId; texts?: readonly WorshipTextId[] };

export type GuideTab = 'hajj' | 'umrah' | 'siyam';

export const WORSHIP_STEPS: Record<GuideTab, readonly WorshipStep[]> = {
  umrah: [
    { id: 'ihram', quote: 'umrah-ihram', texts: ['talbiyah'] },
    { id: 'tawaf', quote: 'umrah-tawaf' },
    { id: 'tawafRakahs', quote: 'umrah-tawaf-rakahs' },
    { id: 'sai', quote: 'umrah-sai', texts: ['safa-tahlil-takbir', 'safa-tahlil'] },
    { id: 'halq', quote: 'umrah-halq' },
    { id: 'after', quote: 'umrah-after' },
  ],
  hajj: [
    { id: 'ihram', quote: 'hajj-ihram', texts: ['talbiyah'] },
    { id: 'mina', quote: 'hajj-mina' },
    { id: 'arafah', quote: 'hajj-arafah', texts: ['arafah'] },
    { id: 'muzdalifah', quote: 'hajj-muzdalifah' },
    { id: 'aqabah', quote: 'hajj-aqabah' },
    { id: 'hady', quote: 'hajj-hady' },
    { id: 'halq', quote: 'hajj-halq' },
    { id: 'ifadah', quote: 'hajj-ifadah' },
    { id: 'sai', quote: 'hajj-sai', texts: ['safa-tahlil-takbir', 'safa-tahlil'] },
    { id: 'tashreeq', quote: 'hajj-tashreeq' },
    { id: 'wada', quote: 'hajj-wada' },
  ],
  siyam: [
    { id: 'hilal', quote: 'siyam-hilal', texts: ['hilal'] },
    { id: 'niyyah', quote: 'siyam-niyyah' },
    { id: 'suhur', quote: 'siyam-suhur' },
    { id: 'imsak', quote: 'siyam-imsak' },
    { id: 'insult', quote: 'siyam-insult', texts: ['fasting-insult'] },
    { id: 'iftar', quote: 'siyam-iftar', texts: ['iftar-thirst', 'iftar-mercy', 'iftar-host'] },
  ],
};
