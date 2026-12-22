import type { HadithRef } from './catalog-types';

/**
 * The part of each approved hadith the badge sheet shows (`docs/plans/rewards-hadith.md`, developer, 22 Dec 2026), keyed by
 * collection and the app's number. The quotes were cut by a script from the pinned source, never typed. `approvedQuote`
 * shows one only when the installed text holds it letter for letter, so a changed text can never be misquoted.
 */
const APPROVED_QUOTES: Readonly<Record<string, string>> = {
  'muslim:1830': 'أَحَبُّ الأَعْمَالِ إِلَى اللَّهِ تَعَالَى أَدْوَمُهَا وَإِنْ قَلَّ',
  'bukhari:6405': 'مَنْ قَالَ سُبْحَانَ اللَّهِ وَبِحَمْدِهِ\u200f.\u200f فِي يَوْمٍ مِائَةَ مَرَّةٍ حُطَّتْ خَطَايَاهُ، وَإِنْ كَانَتْ مِثْلَ زَبَدِ الْبَحْرِ',
  'muslim:1352': 'مَنْ سَبَّحَ اللَّهَ فِي دُبُرِ كُلِّ صَلاَةٍ ثَلاَثًا وَثَلاَثِينَ وَحَمِدَ اللَّهَ ثَلاَثًا وَثَلاَثِينَ وَكَبَّرَ اللَّهَ ثَلاَثًا وَثَلاَثِينَ فَتِلْكَ تِسْعَةٌ وَتِسْعُونَ وَقَالَ تَمَامَ الْمِائَةِ لاَ إِلَهَ إِلاَّ اللَّهُ وَحْدَهُ لاَ شَرِيكَ لَهُ لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَىْءٍ قَدِيرٌ غُفِرَتْ خَطَايَاهُ وَإِنْ كَانَتْ مِثْلَ زَبَدِ الْبَحْرِ',
  'bukhari:5052': 'صُمْ فِي كُلِّ شَهْرٍ ثَلاَثَةً وَاقْرَإِ الْقُرْآنَ فِي كُلِّ شَهْرٍ',
};

/** The approved quote, exactly as `text` holds it, or null when there is none or the text differs by even one letter. */
export function approvedQuote(ref: HadithRef, text: string | null): string | null {
  const quote = APPROVED_QUOTES[`${ref.collection}:${ref.number}`];
  if (quote === undefined || text === null || !text.includes(quote)) {
    return null;
  }
  return quote;
}

/** The hadiths that have an approved quote, for the test that compares them with the catalog. */
export const QUOTED_HADITH_KEYS: readonly string[] = Object.keys(APPROVED_QUOTES);
