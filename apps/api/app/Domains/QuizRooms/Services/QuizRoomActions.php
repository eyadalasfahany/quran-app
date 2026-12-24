<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Services;

use App\Domains\QuizRooms\Contracts\RoomClock;
use App\Domains\QuizRooms\Contracts\RoomSocket;
use App\Domains\QuizRooms\Data\MemberChanges;
use App\Domains\QuizRooms\Data\RoomChange;
use App\Domains\QuizRooms\Data\RoomGame;
use App\Domains\QuizRooms\Data\RoomOptions;
use App\Domains\QuizRooms\Data\RoomState;
use App\Domains\QuizRooms\Data\RoomView;
use App\Domains\QuizRooms\Data\SocketAuth;
use App\Domains\QuizRooms\Enums\RoomStatus;
use App\Domains\QuizRooms\Exceptions\QuizRoomException;
use App\Domains\QuizRooms\Repositories\Contracts\QuestionPoolRepository;
use App\Domains\QuizRooms\Repositories\Contracts\RoomRepository;
use App\Domains\QuizRooms\Support\RoomTokens;
use Closure;

/**
 * What a member does in a room (contract §3). Each request first checks the member token, marks the member online (and
 * the host's non-read requests), then runs one engine rule as one change, then broadcasts it.
 */
final class QuizRoomActions
{
    public function __construct(
        private readonly RoomRepository $rooms,
        private readonly RoomEngine $engine,
        private readonly RoomClock $clock,
        private readonly RoomBroadcaster $broadcaster,
        private readonly RoomSocket $socket,
        private readonly QuestionPoolRepository $pool,
        private readonly QuizRoomService $service,
    ) {}

    public function show(string $id, string $token): RoomView
    {
        [$change, $seat] = $this->act($id, $token, true, fn (RoomState $room): RoomChange => $this->engine->noChange($room));

        return $this->service->view($change->state, $this->clock->nowMs(), $seat, null);
    }

    /**
     * The room as it is, for a phone that is not in it now: nothing changes and the member is not marked online.
     */
    public function peek(string $id, string $token): RoomView
    {
        $room = $this->rooms->find($id) ?? throw QuizRoomException::notFound();

        return $this->service->view($room, $this->clock->nowMs(), $this->seatOf($room, $token), null);
    }

    public function updateOptions(string $id, string $token, RoomOptions $options): RoomView
    {
        return $this->mutateView($id, $token, fn (RoomState $room, int $seat, int $now): RoomChange => $this->engine->updateOptions($room, $seat, $options, $now));
    }

    public function updateMember(string $id, string $token, MemberChanges $changes): RoomView
    {
        return $this->mutateView($id, $token, fn (RoomState $room, int $seat, int $now): RoomChange => $this->engine->updateMember($room, $seat, $changes, $now));
    }

    public function start(string $id, string $token): RoomView
    {
        $current = $this->rooms->find($id) ?? throw QuizRoomException::notFound();
        $seat = $this->seatOf($current, $token);

        if ($seat !== $current->hostSeat) {
            throw QuizRoomException::hostOnly();
        }

        $pool = $this->pool->forCategories($current->options->categories, $current->playedKeys);

        return $this->mutateView($id, $token, fn (RoomState $room, int $seat, int $now): RoomChange => $this->engine->start($room, $seat, $now, $pool));
    }

    public function rematch(string $id, string $token): RoomView
    {
        return $this->mutateView($id, $token, fn (RoomState $room, int $seat, int $now): RoomChange => $this->engine->rematch($room, $seat, $now));
    }

    public function answer(string $id, string $token, int $gameNumber, int $questionIndex, int $position): RoomChange
    {
        [$change] = $this->act($id, $token, false, fn (RoomState $room, int $seat, int $now): RoomChange => $this->engine->answer($room, $seat, $gameNumber, $questionIndex, $position, $now));

        return $change;
    }

    /**
     * The app went to the background. It never marks the member online, unlike every other request.
     */
    public function away(string $id, string $token): void
    {
        $now = $this->clock->nowMs();

        $change = $this->rooms->mutate(
            $id,
            fn (RoomState $room): RoomChange => $this->engine->away($room, $this->seatOf($room, $token), $now),
            fn (RoomState $room): int => $this->engine->nextDueAt($room, $now),
        ) ?? throw QuizRoomException::notFound();

        $this->broadcaster->publish($change, $now);
    }

    /**
     * Every question of the finished game with everyone's answers («إجابات الجميع»).
     */
    public function gameAnswers(string $id, string $token): RoomGame
    {
        [$change] = $this->act($id, $token, true, fn (RoomState $room): RoomChange => $this->engine->noChange($room));
        $room = $change->state;

        // The right answers are in it, so it is given only when no question is left.
        if ($room->status !== RoomStatus::Finished || $room->game === null) {
            throw QuizRoomException::wrongState();
        }

        return $room->game;
    }

    public function leave(string $id, string $token): void
    {
        $this->act($id, $token, false, fn (RoomState $room, int $seat, int $now): RoomChange => $this->engine->leave($room, $seat, $now));
    }

    public function removeMember(string $id, string $token, int $targetSeat): RoomView
    {
        return $this->mutateView($id, $token, fn (RoomState $room, int $seat, int $now): RoomChange => $this->engine->remove($room, $seat, $targetSeat, $now));
    }

    public function close(string $id, string $token): void
    {
        $this->act($id, $token, false, fn (RoomState $room, int $seat): RoomChange => $this->engine->close($room, $seat));
    }

    /**
     * Signs a presence subscription, for the room's current channel only (contract §3).
     */
    public function socketAuth(string $id, string $token, string $socketId, string $channelName): SocketAuth
    {
        [$change, $seat] = $this->act($id, $token, true, fn (RoomState $room): RoomChange => $this->engine->noChange($room));

        if ($change->state->channel() !== $channelName) {
            throw QuizRoomException::wrongState();
        }

        return $this->socket->signPresence($socketId, $change->state->channel(), $seat);
    }

    /**
     * @param  Closure(RoomState, int, int): RoomChange  $operation
     */
    private function mutateView(string $id, string $token, Closure $operation): RoomView
    {
        [$change, $seat] = $this->act($id, $token, false, $operation);

        return $this->service->view($change->state, $this->clock->nowMs(), $seat, null);
    }

    /**
     * Runs one member request as one change. Returns the change and the caller's seat.
     *
     * @param  Closure(RoomState, int, int): RoomChange  $operation
     * @return array{0: RoomChange, 1: int}
     */
    private function act(string $id, string $token, bool $isRead, Closure $operation): array
    {
        $now = $this->clock->nowMs();
        $seat = 0;

        $change = $this->rooms->mutate(
            $id,
            function (RoomState $room) use ($token, $isRead, $now, $operation, &$seat): RoomChange {
                $seat = $this->seatOf($room, $token);

                return $this->engine->act($room, $seat, $isRead, $now, fn (RoomState $inner): RoomChange => $operation($inner, $seat, $now));
            },
            fn (RoomState $room): int => $this->engine->nextDueAt($room, $now),
        ) ?? throw QuizRoomException::notFound();

        $this->broadcaster->publish($change, $now);

        return [$change, $seat];
    }

    private function seatOf(RoomState $room, string $token): int
    {
        $member = $room->memberByTokenHash(RoomTokens::hash($token));

        if ($member === null) {
            throw QuizRoomException::memberRequired();
        }

        return $member->seat;
    }
}
