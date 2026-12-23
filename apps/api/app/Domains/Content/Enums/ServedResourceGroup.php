<?php

declare(strict_types=1);

namespace App\Domains\Content\Enums;

enum ServedResourceGroup: string
{
    case QuranCore = 'quran_core';
    case Mushafs = 'mushafs';
    case Tafsirs = 'tafsirs';
    case Recitations = 'recitations';
    case ChapterRecitations = 'chapter_recitations';
    case Hadith = 'hadith';
    case Azkar = 'azkar';
    case Names = 'names';
    case Duas = 'duas';
    case HadithCollections = 'hadith_collections';
    case HadithExplanations = 'hadith_explanations';
    case Seerah = 'seerah';
    case SvgMushafs = 'svg_mushafs';
    // ADR 0121: tajweed colour overlay pack of an SVG mushaf.
    case SvgMushafTajweed = 'svg_mushaf_tajweed';
    // ADR 0111: prayer fiqh topics for How to pray.
    case PrayerFiqh = 'prayer_fiqh';
    // ADR 0123: word meanings pack (auto-selected like the names pack).
    case WordMeanings = 'word_meanings';
    // ADR 0140: quiz pack (categories, questions, options).
    case Quiz = 'quiz';
    // ADR 0100: riwayah text pack (Shu'bah, Warsh, Qalun), one per riwayah.
    case RiwayahText = 'riwayah_text';

    public static function fromResourceGroup(ResourceGroup $group): self
    {
        return self::from($group->value);
    }
}
