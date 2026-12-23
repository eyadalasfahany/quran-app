<?php

declare(strict_types=1);

namespace App\Domains\Usage\Repositories\Contracts;

use Carbon\CarbonImmutable;

interface UsageReceiptRepository
{
    public function exists(string $receipt): bool;

    /**
     * Stores the receipt unless it is already there. True when this call stored it.
     */
    public function insertIfNew(string $receipt, CarbonImmutable $expiresAt): bool;
}
