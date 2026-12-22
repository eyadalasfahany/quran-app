<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Data;

use App\Domains\Notifications\Enums\PushLocale;
use App\Domains\Notifications\Enums\PushPlatform;
use Spatie\LaravelData\Data;

final class PushSubscriptionData extends Data
{
    public function __construct(
        public readonly string $token,
        public readonly PushPlatform $platform,
        public readonly PushLocale $locale,
    ) {}
}
