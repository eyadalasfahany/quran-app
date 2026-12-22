<?php

declare(strict_types=1);

namespace App\Domains\Usage\Repositories\Eloquent;

use App\Domains\Usage\Data\UsageDailySumData;
use App\Domains\Usage\Data\UsageTotalRowData;
use App\Domains\Usage\Models\UsageDailyTotal;
use App\Domains\Usage\Repositories\Contracts\UsageTotalRepository;
use App\Support\Repositories\EloquentRepository;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Expression;

/**
 * @extends EloquentRepository<UsageDailyTotal>
 */
final class EloquentUsageTotalRepository extends EloquentRepository implements UsageTotalRepository
{
    protected function model(): string
    {
        return UsageDailyTotal::class;
    }

    public function addRows(array $rows, CarbonImmutable $now): void
    {
        $stamp = $now->format('Y-m-d H:i:s.u');

        $values = array_map(static fn (UsageTotalRowData $row): array => [
            'date' => $row->date,
            'platform' => $row->platform,
            'proven' => $row->proven,
            'metric' => $row->metric,
            'value' => $row->value,
            'reports' => $row->reports,
            'created_at' => $stamp,
            'updated_at' => $stamp,
        ], $rows);

        // Adds to the stored totals: the new values are the row's own, so the sum is atomic in the database.
        $this->query()->upsert(
            $values,
            ['date', 'platform', 'proven', 'metric'],
            [
                'value' => new Expression('`value` + values(`value`)'),
                'reports' => new Expression('`reports` + values(`reports`)'),
                'updated_at' => $stamp,
            ],
        );
    }

    public function sumsBetween(CarbonImmutable $from, CarbonImmutable $to, array $metrics, ?string $platform, ?bool $proven): array
    {
        $rows = $this->query()
            ->toBase()
            ->selectRaw('date, metric, SUM(value) AS value, SUM(reports) AS reports')
            ->whereBetween('date', [$from->format('Y-m-d'), $to->format('Y-m-d')])
            ->whereIn('metric', $metrics)
            ->when($platform !== null, static fn ($query) => $query->where('platform', $platform))
            ->when($proven !== null, static fn ($query) => $query->where('proven', $proven))
            ->groupBy('date', 'metric')
            ->orderBy('date')
            ->get();

        return array_values($rows->map(static fn (object $row): UsageDailySumData => new UsageDailySumData(
            date: (string) $row->date,
            metric: (string) $row->metric,
            value: (int) $row->value,
            reports: (int) $row->reports,
        ))->all());
    }
}
