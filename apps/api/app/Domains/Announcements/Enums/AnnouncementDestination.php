<?php

declare(strict_types=1);

namespace App\Domains\Announcements\Enums;

/**
 * Where tapping an announcement item takes the user in the app (ADR 0103, Revision 1). The app maps each value to an Expo
 * Router path and its Menu icon; a value it doesn't know, or `none`, makes the row not tappable.
 */
enum AnnouncementDestination: string
{
    case None = 'none';
    case Tafsir = 'tafsir';
    case Ayah = 'ayah';
    case Seerah = 'seerah';
    case Hadith = 'hadith';
    case Azkar = 'azkar';
    case Duas = 'duas';
    case PrayerGuide = 'prayer_guide';
    case Salah = 'salah';
    case DailyGoals = 'daily_goals';
    case ReaderSettings = 'reader_settings';
    case Discover = 'discover';
    case Quiz = 'quiz';
    case Rewards = 'rewards';
    case Fiqh = 'fiqh';

    public function needsVerse(): bool
    {
        return $this === self::Tafsir || $this === self::Ayah;
    }
}
