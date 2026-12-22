<?php

declare(strict_types=1);

namespace App\Domains\Usage\Services;

use App\Domains\Usage\Data\DailyReportData;

/**
 * The string the phone signs (ADR 0137): «usage:v1:» then the date, platform, every number as sent, the four badges,
 * the band and 1 or 0 for the two flags, joined by colons. It is built from the values as sent, before any clamping.
 */
final class UsageCanonicalReport
{
    public function of(DailyReportData $report): string
    {
        return 'usage:v1:'.implode(':', [
            $report->date->format('Y-m-d'),
            $report->platform->value,
            $report->activity->pages,
            $report->activity->ayahs,
            $report->activity->readingMinutes,
            $report->activity->listeningMinutes,
            $report->activity->tasbih,
            $report->activity->azkarSessions,
            $report->activity->hadithRead,
            $report->activity->duasRead,
            $report->badges->bronze,
            $report->badges->silver,
            $report->badges->gold,
            $report->badges->platinum,
            $report->streakBand->value,
            $report->firstOfWeek ? 1 : 0,
            $report->firstOfMonth ? 1 : 0,
        ]).':'.implode(',', $report->badgeIds);
    }
}
