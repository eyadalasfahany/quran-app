<?php

declare(strict_types=1);

namespace Tests\Support;

use App\Domains\QuizRooms\Contracts\RoomSocket;
use App\Domains\QuizRooms\Data\SocketAuth;

/**
 * Records every socket event and answers presence from a list the test sets. A null list stands for Reverb unreachable.
 */
final class FakeRoomSocket implements RoomSocket
{
    /** @var list<array{channel: string, event: string, payload: array<string, mixed>}> */
    public array $events = [];

    /** @var list<int>|null */
    public ?array $present = null;

    public function publish(string $channel, string $event, array $payload): void
    {
        $this->events[] = ['channel' => $channel, 'event' => $event, 'payload' => $payload];
    }

    public function presentSeats(string $channel): ?array
    {
        return $this->present;
    }

    public function signPresence(string $socketId, string $channel, int $seat): SocketAuth
    {
        return new SocketAuth(
            auth: 'FIXTURE-key:'.hash('sha256', $socketId.':'.$channel),
            channelData: json_encode(['user_id' => (string) $seat], JSON_THROW_ON_ERROR),
        );
    }

    /**
     * @return list<string>
     */
    public function eventNames(): array
    {
        return array_map(static fn (array $event): string => $event['event'], $this->events);
    }
}
