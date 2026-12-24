<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use App\Domains\QuizRooms\Enums\RoomStatus;
use Spatie\LaravelData\Data;

/**
 * What a member gets back: the room, the server's time, the member's own seat and answer (contract §3). `answerCorrect` is
 * null in timed until the reveal; in fastest it is known at once. `token` is set only on create and join.
 */
final class RoomView extends Data
{
    public function __construct(
        public RoomState $room,
        public int $nowMs,
        public int $seat,
        public ?int $answerPosition,
        public ?bool $answerCorrect,
        public ?string $token = null,
    ) {}

    /**
     * @return list<MemberView>
     */
    public function memberViews(): array
    {
        $views = [];

        foreach ($this->room->membersBySeat() as $member) {
            $player = $this->room->game?->playerBySeat($member->seat);
            $views[] = new MemberView(
                $member,
                $player === null ? 0 : $player->score,
                $player === null ? 0 : $player->answerMs,
            );
        }

        return $views;
    }

    /**
     * The seats that answered the current question, in seat order. Empty outside a question.
     *
     * @return list<int>
     */
    public function answeredSeats(): array
    {
        $game = $this->room->game;

        if ($game === null || $this->room->status === RoomStatus::Lobby) {
            return [];
        }

        $seats = array_map(static fn ($answer): int => $answer->seat, $game->answers);
        sort($seats);

        return $seats;
    }
}
