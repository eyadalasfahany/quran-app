<?php

declare(strict_types=1);

namespace App\Domains\Usage\Repositories\Contracts;

use App\Domains\Usage\Data\UsageDailySumData;
use App\Domains\Usage\Data\UsageTotalRowData;
use Carbon\CarbonImmutable;

interface UsageTotalRepository
{
    /**
     * Adds the rows to their totals in one statement. The rows arrive in a fixed order, so locks are taken in order.
     *
     * @param  list<UsageTotalRowData>  $rows
     */
    public function addRows(array $rows, CarbonImmutable $now): void;

    /**
     * Sums the metrics per day over a date range, optionally for one platform or one proof.
     *
     * @param  list<string>  $metrics
     * @return list<UsageDailySumData>
     */
    public function sumsBetween(CarbonImmutable $from, CarbonImmutable $to, array $metrics, ?string $platform, ?bool $proven): array;
}
