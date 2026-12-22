/** How Quran search groups its results: all of them, or by one division (ayah = verse number). */
export type SearchFilter = 'all' | 'surah' | 'juz' | 'hizb' | 'rub' | 'ayah';

export const SEARCH_FILTERS: readonly SearchFilter[] = ['all', 'surah', 'juz', 'hizb', 'rub', 'ayah'];
