<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Services;

use App\Domains\Notifications\Enums\PushLocale;
use App\Domains\Notifications\Jobs\SendBroadcastJob;
use App\Domains\Notifications\Models\Broadcast;
use App\Domains\Notifications\Repositories\Contracts\BroadcastRepository;
use App\Domains\Notifications\Repositories\Contracts\PushSubscriptionRepository;
use App\Integrations\Expo\ExpoOutcome;
use App\Integrations\Expo\ExpoPushClient;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final class BroadcastService
{
    public function __construct(
        private readonly BroadcastRepository $broadcasts,
        private readonly PushSubscriptionRepository $subscriptions,
        private readonly BroadcastMessageBuilder $messages,
        private readonly ExpoPushClient $expo,
    ) {}

    /**
     * Moves a draft to sending once. A second click or a concurrent request finds it no longer a draft and does nothing.
     * The phones are fixed by the highest id at this moment, so a phone that joins later is not included.
     */
    public function start(Broadcast $broadcast): bool
    {
        $maxId = $this->subscriptions->maxId();
        $recipients = $this->subscriptions->countUpTo($maxId);

        return DB::transaction(function () use ($broadcast, $maxId, $recipients): bool {
            if (! $this->broadcasts->markSendingIfDraft($broadcast->id, $recipients)) {
                return false;
            }

            SendBroadcastJob::dispatch($broadcast->id, $maxId)->afterCommit();

            return true;
        });
    }

    public function finish(int $broadcastId): void
    {
        $this->broadcasts->markSent($broadcastId, CarbonImmutable::now());
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function updateDraft(int $broadcastId, array $attributes): bool
    {
        return $this->broadcasts->updateIfDraft($broadcastId, $attributes);
    }

    /**
     * Sends the draft's current text to one token. Nothing is stored and the token is never logged.
     */
    public function sendTest(Broadcast $draft, string $token, PushLocale $locale): ExpoOutcome
    {
        return $this->expo->send([$this->messages->build($draft, $locale, $token)])[0];
    }
}
