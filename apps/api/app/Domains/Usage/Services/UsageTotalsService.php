<?php

declare(strict_types=1);

namespace App\Domains\Usage\Services;

use App\Domains\Usage\Data\UsageBadgeEarnedData;
use App\Domains\Usage\Data\UsageDayFigureData;
use App\Domains\Usage\Data\UsageFigureData;
use App\Domains\Usage\Enums\UsageMetric;
use App\Domains\Usage\Enums\UsagePlatform;
use App\Domains\Usage\Repositories\Contracts\UsageBadgeTotalRepository;
use App\Domains\Usage\Repositories\Contracts\UsageTotalRepository;
use Carbon\CarbonImmutable;

/**
 * Reads the totals for the admin panel (ADR 0137). Numbers only. Reports arrive after their day ends, so the last
 * full day is the latest day with data.
 */
final class UsageTotalsService
{
    public function __construct(
        private readonly UsageTotalRepository $totals,
        private readonly UsageBadgeTotalRepository $badgeTotals,
        private readonly UsageBadgeCatalog $catalog,
    ) {}

    public function lastFullDay(CarbonImmutable $now): CarbonImmutable
    {
        return $now->startOfDay()->subDay();
    }

    /**
     * The most recent Saturday on or before the given day (Saturday starts the week).
     */
    public function weekStart(CarbonImmutable $day): CarbonImmutable
    {
        $daysSinceSaturday = ($day->dayOfWeek + 1) % 7;

        return $day->subDays($daysSinceSaturday);
    }

    public function monthStart(CarbonImmutable $day): CarbonImmutable
    {
        return $day->startOfMonth();
    }

    public function figure(
        UsageMetric $metric,
        CarbonImmutable $from,
        CarbonImmutable $to,
        ?UsagePlatform $platform = null,
        ?bool $proven = null,
    ): UsageFigureData {
        $value = 0;
        $reports = 0;

        foreach ($this->totals->sumsBetween($from, $to, [$metric->value], $platform?->value, $proven) as $row) {
            $value += $row->value;
            $reports += $row->reports;
        }

        return new UsageFigureData(value: $value, reports: $reports);
    }

    /**
     * One figure per day over the range, zero for a day with no data.
     *
     * @return list<UsageDayFigureData>
     */
    public function daily(
        UsageMetric $metric,
        CarbonImmutable $from,
        CarbonImmutable $to,
        ?UsagePlatform $platform = null,
        ?bool $proven = null,
    ): array {
        $byDate = [];

        foreach ($this->totals->sumsBetween($from, $to, [$metric->value], $platform?->value, $proven) as $row) {
            $byDate[$row->date] = new UsageFigureData(value: $row->value, reports: $row->reports);
        }

        $days = [];

        for ($day = $from; $day->lessThanOrEqualTo($to); $day = $day->addDay()) {
            $key = $day->format('Y-m-d');
            $days[] = new UsageDayFigureData(date: $key, figure: $byDate[$key] ?? new UsageFigureData(value: 0, reports: 0));
        }

        return $days;
    }

    /**
     * The badges somebody earned over the range, most earned first (ties by id). A badge nobody earned is not listed.
     *
     * @return list<UsageBadgeEarnedData>
     */
    public function earnedBadges(CarbonImmutable $from, CarbonImmutable $to): array
    {
        $badges = [];

        foreach ($this->badgeTotals->earnedBetween($from, $to) as $sum) {
            $definition = $this->catalog->find($sum->badgeId);

            if ($definition === null || $sum->earned < 1) {
                continue;
            }

            $badges[] = new UsageBadgeEarnedData(
                id: $definition->id,
                ar: $definition->ar,
                en: $definition->en,
                tier: $definition->tier,
                readers: new UsageFigureData(value: $sum->earned, reports: $sum->earned),
            );
        }

        usort($badges, static fn (UsageBadgeEarnedData $a, UsageBadgeEarnedData $b): int => [$b->readers->value, $a->id] <=> [$a->readers->value, $b->id]);

        return $badges;
    }
}
