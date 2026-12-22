<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Models;

use App\Domains\Notifications\Enums\PushLocale;
use App\Domains\Notifications\Enums\PushPlatform;
use Carbon\CarbonImmutable;
use Database\Factories\PushSubscriptionFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;

/**
 * @property int $id
 * @property string $token
 * @property PushPlatform $platform
 * @property PushLocale $locale
 * @property CarbonImmutable $last_seen_at
 */
final class PushSubscription extends Model
{
    /** @use HasFactory<PushSubscriptionFactory> */
    use HasFactory;

    use Prunable;

    protected $table = 'push_subscriptions';

    public $timestamps = false;

    protected $fillable = [
        'token',
        'platform',
        'locale',
        'last_seen_at',
    ];

    protected static function newFactory(): PushSubscriptionFactory
    {
        return PushSubscriptionFactory::new();
    }

    protected function casts(): array
    {
        return [
            'platform' => PushPlatform::class,
            'locale' => PushLocale::class,
            'last_seen_at' => 'immutable_datetime',
        ];
    }

    /**
     * @return Builder<PushSubscription>
     */
    public function prunable(): Builder
    {
        return self::query()->where('last_seen_at', '<', now()->subDays((int) config('notifications.push_subscriptions.stale_after_days', 180)));
    }
}
