<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Services;

use App\Domains\Notifications\Data\PushReachData;
use App\Domains\Notifications\Data\PushSubscriptionData;
use App\Domains\Notifications\Enums\PushLocale;
use App\Domains\Notifications\Enums\PushPlatform;
use App\Domains\Notifications\Repositories\Contracts\PushSubscriptionRepository;
use Carbon\CarbonImmutable;

final class PushSubscriptionService
{
    public function __construct(private readonly PushSubscriptionRepository $subscriptions) {}

    public function register(PushSubscriptionData $data): void
    {
        $this->subscriptions->upsertByToken($data, CarbonImmutable::now());
    }

    public function unregister(string $token): void
    {
        $this->subscriptions->deleteByToken($token);
    }

    /**
     * Numbers only: no token and no list of phones leaves this method.
     */
    public function reach(): PushReachData
    {
        $total = 0;
        $ios = 0;
        $android = 0;
        $arabic = 0;
        $english = 0;

        foreach ($this->subscriptions->countsByPlatformAndLocale() as $row) {
            $total += $row['total'];

            if ($row['platform'] === PushPlatform::Ios->value) {
                $ios += $row['total'];
            } elseif ($row['platform'] === PushPlatform::Android->value) {
                $android += $row['total'];
            }

            if ($row['locale'] === PushLocale::Arabic->value) {
                $arabic += $row['total'];
            } elseif ($row['locale'] === PushLocale::English->value) {
                $english += $row['total'];
            }
        }

        return new PushReachData(total: $total, ios: $ios, android: $android, arabic: $arabic, english: $english);
    }
}
