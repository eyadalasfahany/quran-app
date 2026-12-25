import type { GuideImageId } from './images';
import type { GuideTextId } from './texts';

/**
 * The how-to-pray guide (ADR 0101): wudu, then one prayer of two rak'ahs with a «ماذا بعد؟» table for the others, then
 * the voluntary prayers («النوافل», ADR 0154). The form follows the developer's reference guide ("My Prayer"); the words
 * are Hisn al-Muslim's (`texts.ts`), or a reviewed hadith excerpt.
 *
 * Each step's title and instruction are interface copy, `prayerGuide.steps.<id>.title` and `.body` in the locale
 * files. `texts` are the words said in that step, in order. `surah` names a surah to recite: the guide shows its name
 * only and opens it in the reader (ADR 0014: no Quran text, transliteration or translation here). `repeat` is how
 * many times the action is done (wudu washes).
 */
export type GuidePart = 'wudu' | 'salah' | 'nafl' | 'fiqh';

export type GuideStep = {
  id: string;
  sketch: GuideImageId | null;
  texts?: readonly GuideTextId[];
  surah?: number;
  repeat?: number;
  /** The «ماذا بعد؟» table of rak'ahs for each prayer, drawn in place of the sketch. */
  table?: 'rakahs';
  /** A list drawn under the step: «سنن القراءة» (`SUNNAH_RECITATIONS`) or the khuff points (`KHUFF_POINTS`). */
  list?: 'sunnahRecitations' | 'khuff';
  /** The hadith the step's instruction restates; shown as a citation under the step (ADR 0154). */
  refs?: readonly HadithRef[];
};

export const WUDU_STEPS: readonly GuideStep[] = [
  { id: 'wuduIntention', sketch: 'wudu-niyyah', texts: ['wudu-bismillah'] },
  { id: 'wuduHands', sketch: 'wudu-hands', repeat: 3 },
  { id: 'wuduMouth', sketch: 'wudu-mouth', repeat: 3 },
  { id: 'wuduNose', sketch: 'wudu-nose', repeat: 3 },
  { id: 'wuduFace', sketch: 'wudu-face', repeat: 3 },
  { id: 'wuduArms', sketch: 'wudu-arms', repeat: 3 },
  { id: 'wuduHead', sketch: 'wudu-head', repeat: 1 },
  { id: 'wuduEars', sketch: 'wudu-ears', repeat: 1 },
  // Washing the feet, and wiping over khuffs in their place (developer, 29 Nov 2026: part of this step, not its own).
  { id: 'wuduFeet', sketch: 'wudu-feet', repeat: 3, list: 'khuff' },
  { id: 'wuduAfter', sketch: 'wudu-niyyah', texts: ['wudu-shahada', 'wudu-tawwabin'] },
];

export const SALAH_STEPS: readonly GuideStep[] = [
  { id: 'takbir', sketch: 'takbir', texts: ['takbir'] },
  { id: 'qiyam', sketch: 'qiyam', texts: ['istiadha'] },
  { id: 'fatiha', sketch: 'qiyam', surah: 1 },
  { id: 'surah', sketch: 'qiyam', surah: 112 },
  { id: 'ruku', sketch: 'ruku', texts: ['takbir', 'ruku'] },
  { id: 'itidal', sketch: 'itidal', texts: ['rising', 'rabbana'] },
  { id: 'sujood', sketch: 'sujood', texts: ['takbir', 'sujood'] },
  { id: 'julus', sketch: 'julus', texts: ['takbir', 'between-sajdas'] },
  { id: 'sujood2', sketch: 'sujood', texts: ['takbir', 'sujood'] },
  { id: 'rakah2', sketch: 'qiyam', texts: ['takbir'] },
  { id: 'tashahhud', sketch: 'tashahhud', texts: ['tashahhud'] },
  { id: 'whatNext', sketch: null, table: 'rakahs' },
  { id: 'salawat', sketch: 'seated', texts: ['salawat'] },
  { id: 'taslimRight', sketch: 'taslim-right', texts: ['taslim'] },
  { id: 'taslimLeft', sketch: 'taslim-left', texts: ['taslim'] },
  { id: 'afterPrayer', sketch: 'seated', texts: ['after-subhanallah', 'after-alhamdulillah', 'after-allahuakbar', 'after-tahlil'] },
  { id: 'sunnahRecitations', sketch: null, list: 'sunnahRecitations' },
];

/**
 * A hadith the app can open: `hadithNumber` is the collection's number in the app's hadith data (the reader route);
 * `cite` is the number people quote (for Muslim, Fuad Abd al-Baqi's), shown in the label.
 */
export type HadithRef = {
  collection: 'bukhari' | 'muslim' | 'nasai' | 'abudawud' | 'tirmidhi' | 'ibnmajah';
  hadithNumber: string;
  cite: string;
};

/** «النوافل» (ADR 0154): istikhara and the prayer of need: separate prayers, not steps, so no drawing or number. Each one's words are in `GUIDE_TEXTS`, its hadith in `refs`. */
export const NAFL_STEPS: readonly GuideStep[] = [
  { id: 'istikhara', sketch: null, texts: ['istikhara'], refs: [{ collection: 'bukhari', hadithNumber: '1166', cite: '1166' }] },
  { id: 'hajah', sketch: null, texts: ['hajah'], refs: [{ collection: 'ibnmajah', hadithNumber: '1385', cite: '1385' }] },
];

/**
 * «المسح على الخفين»: each point is interface copy (`prayerGuide.khuff.<id>`) that restates its hadith, and opens it in
 * the app's collection (checked against the text, 29 Nov 2026). The last point records that scholars differ on socks
 * that are not leather and cites both sides' hadith; the guide gives no ruling of its own (ADR 0101 §12).
 */
export const KHUFF_POINTS: readonly { id: string; refs: readonly HadithRef[] }[] = [
  { id: 'purity', refs: [{ collection: 'bukhari', hadithNumber: '206', cite: '206' }] },
  { id: 'duration', refs: [{ collection: 'muslim', hadithNumber: '639', cite: '276' }] },
  { id: 'top', refs: [{ collection: 'abudawud', hadithNumber: '162', cite: '162' }] },
  { id: 'janabah', refs: [{ collection: 'tirmidhi', hadithNumber: '96', cite: '96' }] },
  {
    id: 'socks',
    refs: [
      { collection: 'tirmidhi', hadithNumber: '99', cite: '99' },
      { collection: 'abudawud', hadithNumber: '159', cite: '159' },
    ],
  },
];

/**
 * «سنن القراءة»: what is reported from the Prophet ﷺ about recitation in particular prayers. Every item is a hadith in the app's own collections,
 * checked against its text (29 Nov 2026), and opens there; each surah opens in the reader. Where a prayer has two
 * reported sets, both are listed as options.
 */
export const SUNNAH_RECITATIONS: readonly {
  id: string;
  options: readonly { surahs: readonly number[]; refs: readonly HadithRef[] }[];
}[] = [
  {
    id: 'fridayFajr',
    options: [
      {
        surahs: [32, 76],
        refs: [
          { collection: 'bukhari', hadithNumber: '891', cite: '891' },
          { collection: 'muslim', hadithNumber: '2034', cite: '880' },
        ],
      },
    ],
  },
  {
    id: 'jumuah',
    options: [
      { surahs: [62, 63], refs: [{ collection: 'muslim', hadithNumber: '2026', cite: '877' }] },
      { surahs: [87, 88], refs: [{ collection: 'muslim', hadithNumber: '2028', cite: '878' }] },
    ],
  },
  {
    id: 'eid',
    options: [
      { surahs: [87, 88], refs: [{ collection: 'muslim', hadithNumber: '2028', cite: '878' }] },
      { surahs: [50, 54], refs: [{ collection: 'muslim', hadithNumber: '2059', cite: '891' }] },
    ],
  },
  { id: 'fajrSunnah', options: [{ surahs: [109, 112], refs: [{ collection: 'muslim', hadithNumber: '1690', cite: '726' }] }] },
  { id: 'witr', options: [{ surahs: [87, 109, 112], refs: [{ collection: 'nasai', hadithNumber: '1699', cite: '1699' }] }] },
  // The Prophet's ﷺ instruction to Mu'adh when leading 'Isha (Muslim 465 names the prayer; Bukhari 705 does not).
  { id: 'isha', options: [{ surahs: [91, 87, 96, 92], refs: [{ collection: 'muslim', hadithNumber: '1041', cite: '465' }] }] },
  { id: 'maghrib', options: [{ surahs: [52], refs: [{ collection: 'bukhari', hadithNumber: '765', cite: '765' }] }] },
];

export const GUIDE_STEPS: Record<GuidePart, readonly GuideStep[]> = {
  wudu: WUDU_STEPS,
  salah: SALAH_STEPS,
  nafl: NAFL_STEPS,
  fiqh: [],
};

/** The «ماذا بعد؟» table: each obligatory prayer and its rak'ahs, in the day's order. */
export const RAKAHS = [
  { prayer: 'fajr', rakahs: 2 },
  { prayer: 'dhuhr', rakahs: 4 },
  { prayer: 'asr', rakahs: 4 },
  { prayer: 'maghrib', rakahs: 3 },
  { prayer: 'isha', rakahs: 4 },
] as const;
