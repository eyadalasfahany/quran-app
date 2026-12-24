<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Services;

use App\Domains\QuizRooms\Contracts\RoomClock;
use App\Domains\QuizRooms\Contracts\RoomSocket;
use App\Domains\QuizRooms\Data\RoomState;
use App\Domains\QuizRooms\Repositories\Contracts\RoomRepository;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * The clock's work (contract §5, plan §3): every room whose deadline has come is moved on, then broadcast. One room's
 * failure is logged without names and pushes that room one second on; the others go on.
 */
final class QuizRoomClock
{
    public function __construct(
        private readonly RoomRepository $rooms,
        private readonly RoomEngine $engine,
        private readonly RoomClock $clock,
        private readonly RoomBroadcaster $broadcaster,
        private readonly RoomSocket $socket,
        private readonly int $batch,
        private readonly int $retryMs,
    ) {}

    /**
     * One pass over the due rooms. Returns how many were looked at.
     */
    public function tick(): int
    {
        $now = $this->clock->nowMs();
        $ids = $this->rooms->dueRoomIds($now, $this->batch);

        foreach ($ids as $id) {
            try {
                $this->advance($id, $now);
            } catch (Throwable $exception) {
                Log::error('Quiz clock: a room could not be moved on.', ['error' => $exception::class]);
                $this->rooms->postpone($id, $now + $this->retryMs);
            }
        }

        return count($ids);
    }

    /**
     * Moves one room on at `$now`. A room that no longer exists loses its deadline.
     */
    public function advance(string $id, int $now): void
    {
        $room = $this->rooms->find($id);

        if (! $room instanceof RoomState) {
            $this->rooms->forget($id);

            return;
        }

        $ask = $this->engine->presenceDue($room, $now);
        $present = $ask ? $this->socket->presentSeats($room->channel()) : null;

        $change = $this->rooms->mutate(
            $id,
            fn (RoomState $state) => $this->engine->advance($state, $now, $present, $ask),
            fn (RoomState $state): int => $this->engine->nextDueAt($state, $now),
            writeUnchanged: true,
        );

        if ($change === null) {
            $this->rooms->forget($id);

            return;
        }

        $this->broadcaster->publish($change, $now);
    }
}
