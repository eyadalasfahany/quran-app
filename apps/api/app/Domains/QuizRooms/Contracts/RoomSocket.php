<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Contracts;

use App\Domains\QuizRooms\Data\SocketAuth;

/**
 * The room's socket, as the domain sees it (contract §4). `publish` never throws: a failure is logged without names and
 * never fails the request that changed the room. `presentSeats` returns null when Reverb cannot be asked.
 */
interface RoomSocket
{
    /**
     * @param  array<string, mixed>  $payload
     */
    public function publish(string $channel, string $event, array $payload): void;

    /**
     * @return list<int>|null
     */
    public function presentSeats(string $channel): ?array;

    public function signPresence(string $socketId, string $channel, int $seat): SocketAuth;
}
