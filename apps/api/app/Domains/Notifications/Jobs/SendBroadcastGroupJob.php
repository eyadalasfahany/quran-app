<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Jobs;

use App\Domains\Notifications\Services\BroadcastDeliveryService;
use App\Integrations\Expo\ExpoRateLimitedException;
use Illuminate\Bus\Batchable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * Carries subscription ids only, never tokens. Only a 429 that Expo sent before accepting anything is retried.
 */
final class SendBroadcastGroupJob implements ShouldQueue
{
    use Batchable;
    use Queueable;

    public int $tries = 4;

    public int $timeout = 60;

    /**
     * @param  list<int>  $subscriptionIds
     */
    public function __construct(
        public readonly int $broadcastId,
        public readonly array $subscriptionIds,
    ) {}

    public function handle(BroadcastDeliveryService $delivery): void
    {
        try {
            $delivery->sendGroup($this->broadcastId, $this->subscriptionIds);
        } catch (ExpoRateLimitedException $exception) {
            if ($this->attempts() < $this->tries) {
                $this->release($exception->retryAfterSeconds);

                return;
            }

            $delivery->failGroup($this->broadcastId, count($this->subscriptionIds));
        }
    }
}
