<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Services;

use App\Domains\Notifications\Jobs\CheckBroadcastReceiptsJob;
use App\Domains\Notifications\Models\PushSubscription;
use App\Domains\Notifications\Repositories\Contracts\BroadcastRepository;
use App\Domains\Notifications\Repositories\Contracts\PushSubscriptionRepository;
use App\Integrations\Expo\ExpoPushClient;
use App\Integrations\Expo\ExpoRateLimitedException;
use App\Integrations\Expo\ExpoRequestException;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Sends one group of up to 100 phones and reads its receipts. Each phone is claimed before Expo is called, and the claim
 * is kept after any outcome except a definite 429, so a phone never gets the same broadcast twice, however it is grouped.
 */
final class BroadcastDeliveryService
{
    private const int CLAIM_SECONDS = 604800;

    private const int RECEIPTS_DELAY_MINUTES = 15;

    public function __construct(
        private readonly BroadcastRepository $broadcasts,
        private readonly PushSubscriptionRepository $subscriptions,
        private readonly BroadcastMessageBuilder $messages,
        private readonly ExpoPushClient $expo,
    ) {}

    /**
     * @param  list<int>  $subscriptionIds
     *
     * @throws ExpoRateLimitedException only when Expo refused the group before sending it, so a retry is safe.
     */
    public function sendGroup(int $broadcastId, array $subscriptionIds): void
    {
        $broadcast = $this->broadcasts->find($broadcastId);

        if ($broadcast === null) {
            return;
        }

        $targets = array_values(array_filter(
            $this->subscriptions->findByIds($subscriptionIds),
            static fn (PushSubscription $subscription): bool => Cache::add(self::phoneClaim($broadcastId, $subscription->id), true, self::CLAIM_SECONDS),
        ));

        if ($targets === []) {
            return;
        }

        $messages = array_map(
            fn (PushSubscription $subscription): array => $this->messages->build($broadcast, $subscription->locale, $subscription->token),
            $targets,
        );

        $sentAt = CarbonImmutable::now();

        try {
            $outcomes = $this->expo->send($messages);
        } catch (ExpoRateLimitedException $exception) {
            foreach ($targets as $subscription) {
                Cache::forget(self::phoneClaim($broadcastId, $subscription->id));
            }

            throw $exception;
        } catch (ExpoRequestException) {
            $this->broadcasts->adjustCounts($broadcastId, 0, count($targets), 0);

            return;
        }

        /** @var array<string, int> $tickets ticket id => subscription id */
        $tickets = [];

        DB::transaction(function () use ($broadcastId, $targets, $outcomes, $sentAt, &$tickets): void {
            $accepted = 0;
            $failed = 0;
            $removed = 0;

            foreach ($outcomes as $index => $outcome) {
                $subscription = $targets[$index];

                if ($outcome->accepted) {
                    $accepted++;
                    $tickets[(string) $outcome->ticketId] = $subscription->id;

                    continue;
                }

                if ($outcome->errorCode === 'DeviceNotRegistered' && $this->subscriptions->deleteIfSeenBefore($subscription->id, $sentAt) === 1) {
                    $removed++;

                    continue;
                }

                $failed++;
            }

            $this->broadcasts->adjustCounts($broadcastId, $accepted, $failed, $removed);
        });

        if ($tickets !== []) {
            CheckBroadcastReceiptsJob::dispatch($broadcastId, $tickets, $sentAt)
                ->delay(CarbonImmutable::now()->addMinutes(self::RECEIPTS_DELAY_MINUTES));
        }
    }

    /**
     * Counts a group that Expo refused for good (429 after the last attempt) as failed.
     */
    public function failGroup(int $broadcastId, int $size): void
    {
        $this->broadcasts->adjustCounts($broadcastId, 0, $size, 0);
    }

    /**
     * @param  array<array-key, int>  $tickets  ticket id => subscription id
     *
     * @throws ExpoRequestException when Expo could not answer, so the job can retry.
     */
    public function checkReceipts(int $broadcastId, array $tickets, CarbonImmutable $sentAt): void
    {
        $ticketIds = array_map(strval(...), array_keys($tickets));
        $claim = 'broadcast:'.$broadcastId.':receipts:'.hash('sha256', implode(',', $ticketIds));

        if (! Cache::add($claim, true, self::CLAIM_SECONDS)) {
            return;
        }

        try {
            $outcomes = $this->expo->receipts($ticketIds);
        } catch (ExpoRequestException $exception) {
            Cache::forget($claim);

            throw $exception;
        }

        DB::transaction(function () use ($broadcastId, $tickets, $outcomes, $sentAt): void {
            $failed = 0;
            $removed = 0;

            foreach ($tickets as $ticketId => $subscriptionId) {
                $outcome = $outcomes[(string) $ticketId] ?? null;

                // Not ready yet, or Expo said it went fine: the count from the send step stands.
                if ($outcome === null || $outcome->accepted) {
                    continue;
                }

                if ($outcome->errorCode === 'DeviceNotRegistered' && $this->subscriptions->deleteIfSeenBefore($subscriptionId, $sentAt) === 1) {
                    $removed++;
                } else {
                    $failed++;
                }
            }

            $accepted = -($failed + $removed);
            $this->broadcasts->adjustCounts($broadcastId, $accepted, $failed, $removed);
        });
    }

    private static function phoneClaim(int $broadcastId, int $subscriptionId): string
    {
        return 'broadcast:'.$broadcastId.':phone:'.$subscriptionId;
    }
}
