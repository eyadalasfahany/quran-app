<?php

declare(strict_types=1);

namespace App\Integrations\Reverb;

use Illuminate\Broadcasting\Broadcasters\PusherBroadcaster;
use Illuminate\Contracts\Broadcasting\Factory as BroadcastFactory;
use Pusher\Pusher;
use RuntimeException;

/**
 * The Pusher client behind the `reverb` broadcasting connection (ADR 0152): publish, list a presence channel's users, and
 * sign a presence subscription. Plain types only, so the domain owns the contract (App\Domains\QuizRooms\Contracts). Errors
 * are thrown as they come; the domain decides what a failure means.
 */
class ReverbGateway
{
    public function __construct(private readonly BroadcastFactory $broadcast) {}

    /**
     * @param  array<string, mixed>  $payload
     */
    public function trigger(string $channel, string $event, array $payload): void
    {
        $this->client()->trigger($channel, $event, $payload);
    }

    /**
     * The user ids present on a presence channel, as Reverb lists them.
     *
     * @return list<string>
     */
    public function channelUserIds(string $channel): array
    {
        /** @var array{users?: list<array{id?: mixed}>} $response */
        $response = $this->client()->get('/channels/'.$channel.'/users', [], true);

        $ids = [];

        foreach ($response['users'] ?? [] as $user) {
            $ids[] = (string) ($user['id'] ?? '');
        }

        return $ids;
    }

    /**
     * The JSON the Pusher protocol expects back: {"auth": "...", "channel_data": "..."}.
     */
    public function authorizePresence(string $channel, string $socketId, string $userId): string
    {
        return $this->client()->authorizePresenceChannel($channel, $socketId, $userId);
    }

    private function client(): Pusher
    {
        $broadcaster = $this->broadcast->connection('reverb');

        if (! $broadcaster instanceof PusherBroadcaster) {
            throw new RuntimeException('Quiz socket: the reverb broadcast connection is not a Pusher connection.');
        }

        /** @var Pusher $client */
        $client = $broadcaster->getPusher();

        return $client;
    }
}
