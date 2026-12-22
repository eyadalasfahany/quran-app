<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Jobs;

use App\Domains\Notifications\Repositories\Contracts\PushSubscriptionRepository;
use App\Domains\Notifications\Services\BroadcastService;
use App\Integrations\Expo\ExpoPushClient;
use Illuminate\Bus\Batch;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Bus;

/**
 * Walks the phones up to the highest id fixed at start, in groups of 100, and runs one group job per group.
 * Re-running it is safe: each phone is claimed once per broadcast, so nothing is sent twice.
 */
final class SendBroadcastJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $timeout = 60;

    public function __construct(
        public readonly int $broadcastId,
        public readonly int $maxSubscriptionId,
    ) {}

    public function handle(PushSubscriptionRepository $subscriptions, BroadcastService $broadcasts): void
    {
        $groups = [];
        $afterId = 0;

        while (($ids = $subscriptions->idsAfter($afterId, $this->maxSubscriptionId, ExpoPushClient::MAX_MESSAGES_PER_REQUEST)) !== []) {
            $groups[] = new SendBroadcastGroupJob($this->broadcastId, $ids);
            $afterId = end($ids);
        }

        $broadcastId = $this->broadcastId;

        if ($groups === []) {
            $broadcasts->finish($broadcastId);

            return;
        }

        // Failed groups are counted by the group job itself, so the broadcast is sent once every group has finished.
        Bus::batch($groups)
            ->name('broadcast:'.$broadcastId)
            ->allowFailures()
            ->finally(static function (Batch $batch) use ($broadcastId): void {
                app(BroadcastService::class)->finish($broadcastId);
            })
            ->dispatch();
    }
}
