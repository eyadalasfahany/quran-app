<?php

declare(strict_types=1);

namespace App\Domains\Usage\Repositories\Contracts;

use App\Domains\Usage\Data\UsageBadgeRowData;
use App\Domains\Usage\Data\UsageBadgeSumData;
use Carbon\CarbonImmutable;

interface UsageBadgeTotalRepository
{
    /**
     * Adds the rows to their totals in one statement, in the order given.
     *
     * @param  list<UsageBadgeRowData>  $rows
     */
    public function addRows(array $rows, CarbonImmutable $now): void;

    /**
     * How many readers earned each badge over a date range, across platforms and proofs.
     *
     * @return list<UsageBadgeSumData>
     */
    public function earnedBetween(CarbonImmutable $from, CarbonImmutable $to): array;
}
