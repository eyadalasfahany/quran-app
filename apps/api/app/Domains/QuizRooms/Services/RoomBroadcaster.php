<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Services;

use App\Domains\QuizRooms\Contracts\RoomSocket;
use App\Domains\QuizRooms\Data\RoomChange;
use App\Domains\QuizRooms\Data\RoomNotice;
use App\Domains\QuizRooms\Data\RoomState;
use App\Domains\QuizRooms\Data\RoomView;
use App\Domains\QuizRooms\Enums\RoomEvent;
use App\Domains\QuizRooms\Http\Resources\QuizRoomResource;

/**
 * Sends a change's socket messages, after its write succeeded (contract §4): moved on the old channel, then the whole room
 * on the current one, then answered or closed. Nothing here can fail the request.
 */
final class RoomBroadcaster
{
    public function __construct(private readonly RoomSocket $socket) {}

    public function publish(RoomChange $change, int $nowMs): void
    {
        foreach ($change->notices as $notice) {
            if ($notice->event === RoomEvent::Moved) {
                $this->socket->publish($notice->channel, RoomEvent::Moved->value, []);
            }
        }

        // `answered` is the small event of a question that goes on; the whole room would be sent ten times a question.
        $onlyAnswered = array_filter($change->notices, static fn (RoomNotice $notice): bool => $notice->event === RoomEvent::Answered) !== [];

        if ($change->visible && $change->closed === null && ! $onlyAnswered) {
            $this->socket->publish($change->state->channel(), RoomEvent::Room->value, $this->roomPayload($change->state, $nowMs));
        }

        foreach ($change->notices as $notice) {
            if ($notice->event !== RoomEvent::Moved) {
                $this->socket->publish($notice->channel, $notice->event->value, $this->payload($notice));
            }
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function roomPayload(RoomState $room, int $nowMs): array
    {
        return (new QuizRoomResource(new RoomView($room, $nowMs, 0, null, null)))->resolve();
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(RoomNotice $notice): array
    {
        return match ($notice->event) {
            RoomEvent::Answered => [
                'game_number' => $notice->gameNumber,
                'question_index' => $notice->questionIndex,
                'seats' => $notice->seats,
            ],
            RoomEvent::Closed => ['reason' => $notice->reason === null ? '' : $notice->reason->value],
            default => [],
        };
    }
}
