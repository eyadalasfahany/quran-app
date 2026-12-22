<?php

declare(strict_types=1);

namespace App\Domains\Usage\Repositories\Eloquent;

use App\Domains\Usage\Models\UsageReportReceipt;
use App\Domains\Usage\Repositories\Contracts\UsageReceiptRepository;
use App\Support\Repositories\EloquentRepository;
use Carbon\CarbonImmutable;

/**
 * @extends EloquentRepository<UsageReportReceipt>
 */
final class EloquentUsageReceiptRepository extends EloquentRepository implements UsageReceiptRepository
{
    protected function model(): string
    {
        return UsageReportReceipt::class;
    }

    public function exists(string $receipt): bool
    {
        return $this->query()->whereKey($receipt)->exists();
    }

    public function insertIfNew(string $receipt, CarbonImmutable $expiresAt): bool
    {
        $inserted = $this->query()->insertOrIgnore([
            'receipt' => $receipt,
            'expires_at' => $expiresAt->format('Y-m-d H:i:s.u'),
        ]);

        return $inserted > 0;
    }
}
