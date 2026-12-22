<?php

declare(strict_types=1);

namespace App\Domains\Usage\Services;

use App\Domains\Usage\Data\DailyReportData;
use App\Domains\Usage\Data\UsageBadgeRowData;
use App\Domains\Usage\Data\UsageReportAnswerData;
use App\Domains\Usage\Data\UsageTotalRowData;
use App\Domains\Usage\Enums\StreakBand;
use App\Domains\Usage\Enums\UsageMetric;
use App\Domains\Usage\Repositories\Contracts\UsageBadgeTotalRepository;
use App\Domains\Usage\Repositories\Contracts\UsageReceiptRepository;
use App\Domains\Usage\Repositories\Contracts\UsageTotalRepository;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Counts one day's report from one phone into the totals (ADR 0137). The report itself is never stored: only the sums
 * move, and a receipt keyed by the install id stops a retry from counting twice.
 */
final class UsageReportService
{
    /** Receipts live until the day can no longer be reported: the day plus 16 days. */
    private const int RECEIPT_DAYS = 16;

    private const int TRANSACTION_ATTEMPTS = 3;

    public function __construct(
        private readonly UsageSecret $secret,
        private readonly UsageReporterVerifier $verifier,
        private readonly UsageCanonicalReport $canonical,
        private readonly UsageReceiptRepository $receipts,
        private readonly UsageTotalRepository $totals,
        private readonly UsageBadgeTotalRepository $badgeTotals,
        private readonly UsageBadgeCatalog $catalog,
    ) {}

    /**
     * Counts a report once and returns the pass to keep (null when there is none). A repeated report answers with no
     * pass and counts nothing, so a retry is safe.
     */
    public function record(DailyReportData $report, CarbonImmutable $now): UsageReportAnswerData
    {
        $pepper = $this->secret->pepper();
        $reporter = $this->verifier->reporterOf($report);
        $day = $report->date->format('Y-m-d');

        $receipt = hash('sha256', implode("\x1f", [$pepper, 'usage', $day, $report->platform->value, $reporter->installId]));

        if ($this->receipts->exists($receipt)) {
            return new UsageReportAnswerData(pass: null);
        }

        $check = $this->verifier->check($reporter, $report, $this->canonical->of($report), $now);
        $rows = $this->rows($report, $check->proven);
        $badgeRows = $this->badgeRows($report, $check->proven);
        $expiresAt = $report->date->addDays(self::RECEIPT_DAYS);

        DB::transaction(function () use ($receipt, $expiresAt, $rows, $badgeRows, $now): void {
            if (! $this->receipts->insertIfNew($receipt, $expiresAt)) {
                return;
            }

            $this->totals->addRows($rows, $now);
            $this->badgeTotals->addRows($badgeRows, $now);
        }, self::TRANSACTION_ATTEMPTS);

        return new UsageReportAnswerData(pass: $check->pass);
    }

    /**
     * One row per catalogued badge the report lists, in sorted id order. An unknown id counts for nothing.
     *
     * @return list<UsageBadgeRowData>
     */
    private function badgeRows(DailyReportData $report, bool $proven): array
    {
        $day = $report->date->format('Y-m-d');
        $rows = [];

        foreach ($report->badgeIds as $badgeId) {
            if ($this->catalog->find($badgeId) === null) {
                continue;
            }

            $rows[] = new UsageBadgeRowData(
                date: $day,
                platform: $report->platform->value,
                proven: $proven,
                badgeId: $badgeId,
                earned: 1,
            );
        }

        return $rows;
    }

    /**
     * One row per metric, in the enum's order, with the day, platform and proof of this report.
     *
     * @return list<UsageTotalRowData>
     */
    private function rows(DailyReportData $report, bool $proven): array
    {
        $day = $report->date->format('Y-m-d');
        $values = $this->metricValues($report);
        $rows = [];

        foreach (UsageMetric::cases() as $metric) {
            $value = $values[$metric->value] ?? 0;

            $rows[] = new UsageTotalRowData(
                date: $day,
                platform: $report->platform->value,
                proven: $proven,
                metric: $metric->value,
                value: $value,
                reports: $value > 0 ? 1 : 0,
            );
        }

        return $rows;
    }

    /**
     * Every metric's value for one report, numbers clamped to their ceilings (never refused).
     *
     * @return array<string, int>
     */
    private function metricValues(DailyReportData $report): array
    {
        $activity = $report->activity;
        $badges = $report->badges;

        $numbers = [
            [UsageMetric::Pages, $activity->pages],
            [UsageMetric::Ayahs, $activity->ayahs],
            [UsageMetric::ReadingMinutes, $activity->readingMinutes],
            [UsageMetric::ListeningMinutes, $activity->listeningMinutes],
            [UsageMetric::Tasbih, $activity->tasbih],
            [UsageMetric::AzkarSessions, $activity->azkarSessions],
            [UsageMetric::HadithRead, $activity->hadithRead],
            [UsageMetric::DuasRead, $activity->duasRead],
            [UsageMetric::BadgesBronze, $badges->bronze],
            [UsageMetric::BadgesSilver, $badges->silver],
            [UsageMetric::BadgesGold, $badges->gold],
            [UsageMetric::BadgesPlatinum, $badges->platinum],
        ];

        $values = [
            UsageMetric::Readers->value => 1,
            UsageMetric::ReadersQuran->value => $activity->pages > 0 ? 1 : 0,
            UsageMetric::ReadersNewWeek->value => $report->firstOfWeek ? 1 : 0,
            UsageMetric::ReadersNewMonth->value => $report->firstOfMonth ? 1 : 0,
        ];

        foreach ($numbers as [$metric, $number]) {
            $values[$metric->value] = min($number, $metric->ceiling() ?? $number);
        }

        foreach (StreakBand::cases() as $band) {
            $values[$band->metric()->value] = $band === $report->streakBand ? 1 : 0;
        }

        return $values;
    }
}
