<?php

declare(strict_types=1);

namespace App\Domains\Content\Enums;

enum ResourceGroup: string
{
    case QuranCore = 'quran_core';
    case Mushafs = 'mushafs';
    // Ignored, ADR 0014: the sync skips these groups and no row is written.
    case Translations = 'translations';
    case Tafsirs = 'tafsirs';
    // Ignored, ADR 0014.
    case WordByWordTranslations = 'word_by_word_translations';
    // Ignored, ADR 0014.
    case WordByWordTransliterations = 'word_by_word_transliterations';
    case Recitations = 'recitations';
    case ChapterRecitations = 'chapter_recitations';
    case Hadith = 'hadith';
    // ADR 0031: Azkar content is delivered as a fourth content-pack group.
    case Azkar = 'azkar';
    // ADR 0043: 99 Names of Allah as a names pack group.
    case Names = 'names';
    // ADR 0044-duas: Duas content is delivered as its own pack group.
    case Duas = 'duas';
    // ADR 0042: one pack per hadith collection. `hadith` above stays reserved for the deferred HadeethEnc pack.
    case HadithCollections = 'hadith_collections';
    // ADR 0078: HadeethEnc explanations (شرح) as their own optional pack group, one pack per source.
    case HadithExplanations = 'hadith_explanations';
    // ADR 0091: the Seerah book «نور اليقين» (map and timeline), one pack per book.
    case Seerah = 'seerah';
    // ADR 0090: one pack per riwayah of the Madinah page artwork.
    case SvgMushafs = 'svg_mushafs';
    // ADR 0121: the tajweed colour overlay of one SVG mushaf, a separate optional pack (built by mushaf:publish-tajweed).
    case SvgMushafTajweed = 'svg_mushaf_tajweed';
    // ADR 0111: prayer fiqh notes for How to pray (local JSON catalogue).
    case PrayerFiqh = 'prayer_fiqh';
    // ADR 0123: word meanings («الميسر في غريب القرآن الكريم», Itqan), one pack per resource, word ranges per ayah.
    case WordMeanings = 'word_meanings';
    // ADR 0140: the quiz «اختبر معلوماتك» (Dorar «المعلمة»), one pack per source: categories, questions and options.
    case Quiz = 'quiz';
    // ADR 0100: the King Fahd Complex text of one riwayah (Shu'bah, Warsh, Qalun), one pack per riwayah (riwayah-text:import).
    case RiwayahText = 'riwayah_text';

    public function isIgnored(): bool
    {
        return match ($this) {
            self::Translations, self::WordByWordTranslations, self::WordByWordTransliterations => true,
            default => false,
        };
    }

    /**
     * @return list<string>
     */
    public static function ignoredValues(): array
    {
        return array_values(array_map(
            fn (self $group): string => $group->value,
            array_filter(self::cases(), fn (self $group): bool => $group->isIgnored()),
        ));
    }
}
