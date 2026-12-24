<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/** A member as the room shows it: the seat plus the score and answer time of the current game (zero before a game). */
final class MemberView extends Data
{
    public function __construct(
        public RoomMember $member,
        public int $score,
        public int $answerMs,
    ) {}
}
