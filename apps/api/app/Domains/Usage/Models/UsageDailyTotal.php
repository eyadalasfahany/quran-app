<?php

declare(strict_types=1);

namespace App\Domains\Usage\Models;

use App\Domains\Usage\Enums\UsageMetric;
use App\Domains\Usage\Enums\UsagePlatform;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property CarbonImmutable $date
 * @property UsagePlatform $platform
 * @property bool $proven
 * @property UsageMetric $metric
 * @property int $value
 * @property int $reports
 */
final class UsageDailyTotal extends Model
{
    protected $table = 'usage_daily_totals';

    protected $fillable = [
        'date',
        'platform',
        'proven',
        'metric',
        'value',
        'reports',
    ];

    protected function casts(): array
    {
        return [
            'date' => 'immutable_date',
            'platform' => UsagePlatform::class,
            'proven' => 'boolean',
            'metric' => UsageMetric::class,
            'value' => 'integer',
            'reports' => 'integer',
        ];
    }
}
