<?php

declare(strict_types=1);

namespace App\Domains\Usage\Models;

use App\Domains\Usage\Enums\UsagePlatform;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property CarbonImmutable $date
 * @property UsagePlatform $platform
 * @property bool $proven
 * @property string $badge_id
 * @property int $earned
 */
final class UsageBadgeTotal extends Model
{
    protected $table = 'usage_badge_totals';

    protected $fillable = [
        'date',
        'platform',
        'proven',
        'badge_id',
        'earned',
    ];

    protected function casts(): array
    {
        return [
            'date' => 'immutable_date',
            'platform' => UsagePlatform::class,
            'proven' => 'boolean',
            'earned' => 'integer',
        ];
    }
}
