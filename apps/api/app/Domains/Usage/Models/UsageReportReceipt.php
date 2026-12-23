<?php

declare(strict_types=1);

namespace App\Domains\Usage\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;

/**
 * A keyed hash that marks a day's report as counted (ADR 0137). Holds no install id; pruned once it expires.
 *
 * @property string $receipt
 * @property CarbonImmutable $expires_at
 */
final class UsageReportReceipt extends Model
{
    use Prunable;

    protected $table = 'usage_report_receipts';

    protected $primaryKey = 'receipt';

    protected $keyType = 'string';

    public $incrementing = false;

    public $timestamps = false;

    protected $fillable = [
        'receipt',
        'expires_at',
    ];

    protected function casts(): array
    {
        return [
            'expires_at' => 'immutable_datetime',
        ];
    }

    /**
     * @return Builder<UsageReportReceipt>
     */
    public function prunable(): Builder
    {
        return self::query()->where('expires_at', '<', now());
    }
}
