<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Domains\Notifications\Enums\PushLocale;
use App\Domains\Notifications\Enums\PushPlatform;
use App\Domains\Notifications\Models\PushSubscription;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<PushSubscription>
 */
class PushSubscriptionFactory extends Factory
{
    protected $model = PushSubscription::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'token' => 'ExponentPushToken['.Str::random(22).']',
            'platform' => PushPlatform::Ios,
            'locale' => PushLocale::English,
            'last_seen_at' => now(),
        ];
    }
}
