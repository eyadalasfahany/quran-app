<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Services;

use App\Domains\QuizRooms\Contracts\RoomClock;
use App\Domains\QuizRooms\Data\JoinInput;
use App\Domains\QuizRooms\Data\RoomLookup;
use App\Domains\QuizRooms\Data\RoomOptions;
use App\Domains\QuizRooms\Data\RoomPreview;
use App\Domains\QuizRooms\Data\RoomState;
use App\Domains\QuizRooms\Data\RoomView;
use App\Domains\QuizRooms\Enums\InsertOutcome;
use App\Domains\QuizRooms\Enums\RoomIcon;
use App\Domains\QuizRooms\Enums\RoomVisibility;
use App\Domains\QuizRooms\Exceptions\QuizRoomException;
use App\Domains\QuizRooms\Repositories\Contracts\RoomRepository;
use App\Domains\QuizRooms\Support\RoomCodeAttempts;
use App\Domains\QuizRooms\Support\RoomTokens;
use Illuminate\Support\Str;

/**
 * Creating, finding, previewing and joining rooms (contract §3). A code, a public room id or an invite key names the room.
 * Wrong codes are counted (RoomCodeAttempts). Every change is written, then broadcast.
 */
final class QuizRoomService
{
    public function __construct(
        private readonly RoomRepository $rooms,
        private readonly RoomEngine $engine,
        private readonly RoomClock $clock,
        private readonly RoomBroadcaster $broadcaster,
        private readonly RoomCodeAttempts $codeAttempts,
        private readonly int $maxOpenRooms,
        private readonly int $codeAttemptLimit,
        private readonly int $publicListLimit,
    ) {}

    /**
     * A new room with the creator in seat 1 (contract §3, POST quiz/rooms).
     */
    public function create(RoomVisibility $visibility, RoomOptions $options, ?RoomIcon $icon, ?string $name, string $phoneId): RoomView
    {
        $now = $this->clock->nowMs();
        $token = RoomTokens::newToken();
        $id = strtolower((string) Str::ulid());
        $inviteKey = RoomTokens::newInviteKey();
        $creator = new JoinInput(RoomTokens::hash('phone:'.$phoneId), RoomTokens::hash($token), $icon, $name);

        for ($attempt = 1; $attempt <= $this->codeAttemptLimit; $attempt++) {
            $code = $visibility === RoomVisibility::Private ? RoomTokens::newCode() : null;
            $state = $this->engine->create($id, $inviteKey, $code, $visibility, $options, $creator, $now)->state;

            $outcome = $this->rooms->insert($state, $this->engine->nextDueAt($state, $now), $now, $this->maxOpenRooms);

            if ($outcome === InsertOutcome::Created) {
                return $this->view($state, $now, 1, $token);
            }

            if ($outcome === InsertOutcome::Busy) {
                throw QuizRoomException::busy();
            }
        }

        throw QuizRoomException::busy();
    }

    /**
     * What the room looks like before joining (contract §3, POST quiz/rooms/preview).
     */
    public function preview(RoomLookup $lookup, ?string $phoneId): RoomPreview
    {
        $room = $this->findRoom($lookup);

        if ($phoneId !== null && $room->isMemberRemoved(RoomTokens::hash('phone:'.$phoneId))) {
            throw QuizRoomException::removed();
        }

        return RoomPreview::fromRoom($room);
    }

    /**
     * Joins by code, public room id or invite key (contract §3, POST quiz/rooms/join). A phone already in the room gets its
     * seat back with a new token.
     */
    public function join(RoomLookup $lookup, ?RoomIcon $icon, ?string $name, string $phoneId): RoomView
    {
        $room = $this->findRoom($lookup);
        $now = $this->clock->nowMs();
        $token = RoomTokens::newToken();
        $input = new JoinInput(RoomTokens::hash('phone:'.$phoneId), RoomTokens::hash($token), $icon, $name);

        $change = $this->rooms->mutate(
            $room->id,
            fn (RoomState $state) => $this->engine->join($state, $input, $now),
            fn (RoomState $state): int => $this->engine->nextDueAt($state, $now),
        ) ?? throw QuizRoomException::notFound();

        $this->broadcaster->publish($change, $now);

        return $this->view($change->state, $now, (int) $change->seat, $token);
    }

    /**
     * @return list<RoomPreview>
     */
    public function publicRooms(): array
    {
        return array_map(RoomPreview::fromRoom(...), $this->rooms->joinablePublicRooms($this->publicListLimit));
    }

    /**
     * The room a lookup names. Wrong codes count against the address; a room that does not exist, or a private room named
     * by its id, is not found.
     */
    public function findRoom(RoomLookup $lookup): RoomState
    {
        if ($lookup->code !== null) {
            $this->codeAttempts->assertAllowed($lookup->ip);

            $id = $this->rooms->findIdByCode($lookup->code);

            if ($id === null) {
                $this->codeAttempts->recordWrong($lookup->ip);

                throw QuizRoomException::notFound();
            }

            return $this->rooms->find($id) ?? throw QuizRoomException::notFound();
        }

        if ($lookup->roomId !== null) {
            $room = $this->rooms->find($lookup->roomId);

            if ($room === null || $room->visibility !== RoomVisibility::Public) {
                throw QuizRoomException::notFound();
            }

            return $room;
        }

        $id = $lookup->inviteKey !== null ? $this->rooms->findIdByInviteKey($lookup->inviteKey) : null;

        return ($id === null ? null : $this->rooms->find($id)) ?? throw QuizRoomException::notFound();
    }

    /**
     * The member's view of the room now.
     */
    public function view(RoomState $room, int $nowMs, int $seat, ?string $token): RoomView
    {
        $answer = $room->game?->answerBySeat($seat);

        return new RoomView(
            room: $room,
            nowMs: $nowMs,
            seat: $seat,
            answerPosition: $answer?->position,
            answerCorrect: $this->engine->answerCorrect($room, $seat),
            token: $token,
        );
    }
}
