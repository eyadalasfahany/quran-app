<?php

declare(strict_types=1);

namespace App\Domains\Usage\Enums;

/**
 * Every number the server keeps (ADR 0137). The order of the cases is the order rows are written in, so two requests
 * always lock the rows in the same sequence.
 */
enum UsageMetric: string
{
    case Readers = 'readers';
    case ReadersQuran = 'readers_quran';
    case ReadersNewWeek = 'readers_new_week';
    case ReadersNewMonth = 'readers_new_month';
    case Pages = 'pages';
    case Ayahs = 'ayahs';
    case ReadingMinutes = 'reading_minutes';
    case ListeningMinutes = 'listening_minutes';
    case Tasbih = 'tasbih';
    case AzkarSessions = 'azkar_sessions';
    case HadithRead = 'hadith_read';
    case DuasRead = 'duas_read';
    case BadgesBronze = 'badges_bronze';
    case BadgesSilver = 'badges_silver';
    case BadgesGold = 'badges_gold';
    case BadgesPlatinum = 'badges_platinum';
    case StreakNone = 'streak_none';
    case Streak1To6 = 'streak_1_6';
    case Streak7To29 = 'streak_7_29';
    case Streak30To99 = 'streak_30_99';
    case Streak100Plus = 'streak_100_plus';

    /**
     * The ceiling a reported number is clamped to (never refused). Null for the flags and the streak bands, which are
     * 0 or 1 by construction.
     */
    public function ceiling(): ?int
    {
        return match ($this) {
            // A day has 1,300 pages of the Mushaf and 13,000 ayahs at most; no reader reads more in a day.
            self::Pages => 1300,
            self::Ayahs => 13000,
            // A day has 1,440 minutes.
            self::ReadingMinutes, self::ListeningMinutes => 1440,
            self::Tasbih => 50000,
            self::AzkarSessions => 60,
            self::HadithRead, self::DuasRead => 2000,
            // One badge tier per day stays under this.
            self::BadgesBronze, self::BadgesSilver, self::BadgesGold, self::BadgesPlatinum => 500,
            default => null,
        };
    }
}
