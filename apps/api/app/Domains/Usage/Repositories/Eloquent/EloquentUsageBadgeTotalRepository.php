<?php

declare(strict_types=1);

namespace App\Domains\Usage\Repositories\Eloquent;

use App\Domains\Usage\Data\UsageBadgeRowData;
use App\Domains\Usage\Data\UsageBadgeSumData;
use App\Domains\Usage\Models\UsageBadgeTotal;
use App\Domains\Usage\Repositories\Contracts\UsageBadgeTotalRepository;
use App\Support\Repositories\EloquentRepository;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Expression;

/**
 * @extends EloquentRepository<UsageBadgeTotal>
 */
final class EloquentUsageBadgeTotalRepository extends EloquentRepository implements UsageBadgeTotalRepository
{
    protected function model(): string
    {
        return UsageBadgeTotal::class;
    }

    public function addRows(array $rows, CarbonImmutable $now): void
    {
        if ($rows === []) {
            return;
        }

        $stamp = $now->format('Y-m-d H:i:s.u');

        $values = array_map(static fn (UsageBadgeRowData $row): array => [
            'date' => $row->date,
            'platform' => $row->platform,
            'proven' => $row->proven,
            'badge_id' => $row->badgeId,
            'earned' => $row->earned,
            'created_at' => $stamp,
            'updated_at' => $stamp,
        ], $rows);

        $this->query()->upsert(
            $values,
            ['date', 'platform', 'proven', 'badge_id'],
            [
                'earned' => new Expression('`earned` + values(`earned`)'),
                'updated_at' => $stamp,
            ],
        );
    }

    public function earnedBetween(CarbonImmutable $from, CarbonImmutable $to): array
    {
        $rows = $this->query()
            ->toBase()
            ->selectRaw('badge_id, SUM(earned) AS earned')
            ->whereBetween('date', [$from->format('Y-m-d'), $to->format('Y-m-d')])
            ->groupBy('badge_id')
            ->get();

        return array_values($rows->map(static fn (object $row): UsageBadgeSumData => new UsageBadgeSumData(
            badgeId: (string) $row->badge_id,
            earned: (int) $row->earned,
        ))->all());
    }
}
