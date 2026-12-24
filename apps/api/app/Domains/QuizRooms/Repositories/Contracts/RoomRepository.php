<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Repositories\Contracts;

use App\Domains\QuizRooms\Data\RoomChange;
use App\Domains\QuizRooms\Data\RoomState;
use App\Domains\QuizRooms\Enums\InsertOutcome;
use Closure;

/**
 * Stores rooms: one document per room, its indexes, and the deadline set the clock reads (plan §3). Every change is a
 * compare-and-set on the room's revision, so two writers never lose an update.
 */
interface RoomRepository
{
    /**
     * Creates the room, its code and invite-key indexes and its deadline. Reserves the code atomically.
     */
    public function insert(RoomState $room, int $dueAtMs, int $createdAtMs, int $maxOpen): InsertOutcome;

    public function find(string $id): ?RoomState;

    /**
     * The room id a code points to, or null. A stale index is removed when it is met.
     */
    public function findIdByCode(string $code): ?string;

    /**
     * The room id an invite key points to, or null. A stale index is removed when it is met.
     */
    public function findIdByInviteKey(string $key): ?string;

    /**
     * Runs `$change` on a fresh copy of the room and writes the result if it changed. Retries on a revision conflict.
     * Returns the change with its final state, or null when the room does not exist. `$dueAt` gives the next deadline of
     * the state that is written. `$writeUnchanged` (the clock) writes the deadline even when the room did not change, so a due room
     * can never stay due.
     *
     * @param  Closure(RoomState): RoomChange  $change
     * @param  Closure(RoomState): int  $dueAt
     */
    public function mutate(string $id, Closure $change, Closure $dueAt, bool $writeUnchanged = false): ?RoomChange;

    /**
     * Room ids whose deadline has come, earliest first.
     *
     * @return list<string>
     */
    public function dueRoomIds(int $nowMs, int $limit): array;

    /**
     * Sets the room's next deadline without changing the room.
     */
    public function postpone(string $id, int $dueAtMs): void;

    /**
     * Removes a room's deadline (its document is gone).
     */
    public function forget(string $id): void;

    /**
     * Public rooms in lobby that can be joined now, newest first.
     *
     * @return list<RoomState>
     */
    public function joinablePublicRooms(int $limit): array;
}
