import type { QuestionId } from './questionTexts';
import type { SourceQuoteId } from './sourceTexts';
import type { WorshipTextId } from './texts';

/**
 * The steps of the three worship guides (ADR 0126). Each step's title is interface copy,
 * `worshipGuide.<tab>.steps.<id>.title` in the locale files. `quote` names the passage from a page on binbaz.org.sa
 * (sourceTexts.ts) and is filled in for every step; `texts` names the words said in the step (texts.ts) and is
 * filled in where the step has them. `questions` are the fatwas shown under the step (questionTexts.ts, ADR 0157).
 */
export type WorshipStep = { id: string; quote: SourceQuoteId; texts?: readonly WorshipTextId[]; questions?: readonly QuestionId[] };

export type GuideTab = 'hajj' | 'umrah' | 'siyam';

export const WORSHIP_STEPS: Record<GuideTab, readonly WorshipStep[]> = {
  umrah: [
    {
      id: 'prepare',
      quote: 'umrah-prepare',
      questions: ['womenClothes', 'perfume'],
    },
    {
      id: 'ihram',
      quote: 'umrah-ihram',
      texts: ['talbiyah'],
      questions: ['byAir', 'womenCondition', 'prohibitions'],
    },
    { id: 'arrive', quote: 'umrah-arrive' },
    {
      id: 'tawaf',
      quote: 'umrah-tawaf',
      questions: ['raml', 'shoulders', 'tawafDoubt', 'touchingWalls'],
    },
    {
      id: 'tawafRakahs',
      quote: 'umrah-tawaf-rakahs',
      questions: ['rakahsPlace', 'zamzam'],
    },
    {
      id: 'sai',
      quote: 'umrah-sai',
      texts: ['safa-tahlil-takbir', 'safa-tahlil'],
      questions: ['saiHow', 'saiForgotten', 'saiFromMarwah'],
    },
    {
      id: 'halq',
      quote: 'umrah-halq',
      questions: ['trimWhole', 'trimForgotten'],
    },
    {
      id: 'after',
      quote: 'umrah-after',
      questions: ['umrahWada', 'umrahForOthers'],
    },
  ],
  hajj: [
    {
      id: 'ihram',
      quote: 'hajj-ihram',
      texts: ['talbiyah'],
      questions: ['tarwiyahPlace', 'tamattu'],
    },
    {
      id: 'mina',
      quote: 'hajj-mina',
      questions: ['minaNinth', 'shorten'],
    },
    {
      id: 'arafah',
      quote: 'hajj-arafah',
      texts: ['arafah'],
      questions: ['arafahTime', 'arafahDua', 'arafahLeave', 'namirah'],
    },
    {
      id: 'muzdalifah',
      quote: 'hajj-muzdalifah',
      questions: ['muzdalifahNight', 'muzdalifahLeave', 'muzdalifahPass'],
    },
    {
      id: 'aqabah',
      quote: 'hajj-aqabah',
      questions: ['pebbles', 'aqabahNight', 'ramiForOthers'],
    },
    {
      id: 'hady',
      quote: 'hajj-hady',
      questions: ['dayOfNahr', 'noHady'],
    },
    {
      id: 'halq',
      quote: 'hajj-halq',
      questions: ['trimPlace', 'tahallul'],
    },
    {
      id: 'ifadah',
      quote: 'hajj-ifadah',
      questions: ['womenHajjTawaf', 'ifadahWada'],
    },
    {
      id: 'sai',
      quote: 'hajj-sai',
      texts: ['safa-tahlil-takbir', 'safa-tahlil'],
      questions: ['oneSai', 'saiForgotten'],
    },
    {
      id: 'tashreeq',
      quote: 'hajj-tashreeq',
      questions: ['ramiHow', 'ramiNight', 'ramiBeforeNoon', 'minaNights', 'sunsetTwelfth'],
    },
    {
      id: 'wada',
      quote: 'hajj-wada',
      questions: ['wadaRuling', 'womenWada', 'wadaLeft', 'wadaDelay'],
    },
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
