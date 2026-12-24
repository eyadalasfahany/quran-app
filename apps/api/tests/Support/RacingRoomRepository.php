<?php

declare(strict_types=1);

namespace Tests\Support;

use App\Domains\QuizRooms\Data\RoomChange;
use App\Domains\QuizRooms\Data\RoomState;
use App\Domains\QuizRooms\Enums\InsertOutcome;
use App\Domains\QuizRooms\Repositories\Contracts\RoomRepository;
use Closure;

/**
 * Wraps the real repository. The next write that is changed inside `$race` first lets a competing write land, so the
 * first write's compare-and-set fails and it retries on the state the competitor left. Used once, by the race tests.
 */
final class RacingRoomRepository implements RoomRepository
{
    /** @var (Closure(RoomRepository): void)|null */
    public ?Closure $race = null;

    public int $races = 0;

    public function __construct(private readonly RoomRepository $inner) {}

    public function insert(RoomState $room, int $dueAtMs, int $createdAtMs, int $maxOpen): InsertOutcome
    {
        return $this->inner->insert($room, $dueAtMs, $createdAtMs, $maxOpen);
    }

    public function find(string $id): ?RoomState
    {
        return $this->inner->find($id);
    }

    public function findIdByCode(string $code): ?string
    {
        return $this->inner->findIdByCode($code);
    }

    public function findIdByInviteKey(string $key): ?string
    {
        return $this->inner->findIdByInviteKey($key);
    }

    public function mutate(string $id, Closure $change, Closure $dueAt, bool $writeUnchanged = false): ?RoomChange
    {
        $raced = false;

        $wrapped = function (RoomState $state) use ($change, &$raced): RoomChange {
            if (! $raced && $this->race !== null) {
                $raced = true;
                $race = $this->race;
                $this->race = null;
                $this->races++;

                // The competitor's write lands between this change's read and its compare-and-set.
                $race($this->inner);
            }

            return $change($state);
        };

        return $this->inner->mutate($id, $wrapped, $dueAt, $writeUnchanged);
    }

    public function dueRoomIds(int $nowMs, int $limit): array
    {
        return $this->inner->dueRoomIds($nowMs, $limit);
    }

    public function postpone(string $id, int $dueAtMs): void
    {
        $this->inner->postpone($id, $dueAtMs);
    }

    public function forget(string $id): void
    {
        $this->inner->forget($id);
    }

    public function joinablePublicRooms(int $limit): array
    {
        return $this->inner->joinablePublicRooms($limit);
    }
}
