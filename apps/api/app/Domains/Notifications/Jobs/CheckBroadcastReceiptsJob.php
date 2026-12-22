<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Jobs;

use App\Domains\Notifications\Services\BroadcastDeliveryService;
use App\Integrations\Expo\ExpoRateLimitedException;
use App\Integrations\Expo\ExpoRequestException;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * Reads one group's receipts about 15 minutes after its send. Carries ticket and subscription ids only.
 */
final class CheckBroadcastReceiptsJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 4;

    public int $timeout = 60;

    private const int RETRY_SECONDS = 60;

    /**
     * @param  array<array-key, int>  $tickets  ticket id => subscription id
     */
    public function __construct(
        public readonly int $broadcastId,
        public readonly array $tickets,
        public readonly CarbonImmutable $sentAt,
    ) {}

    public function handle(BroadcastDeliveryService $delivery): void
    {
        try {
            $delivery->checkReceipts($this->broadcastId, $this->tickets, $this->sentAt);
        } catch (ExpoRequestException $exception) {
            if ($this->attempts() < $this->tries) {
                $this->release($exception instanceof ExpoRateLimitedException ? $exception->retryAfterSeconds : self::RETRY_SECONDS);
            }
        }
    }
}
