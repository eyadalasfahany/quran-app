<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Enums;

/** The difficulty the room asks for; mixed is 40% easy, 40% medium and 20% hard (plan §2). */
enum RoomDifficulty: string
{
    case Mixed = 'mixed';
    case Easy = 'easy';
    case Medium = 'medium';
    case Hard = 'hard';
}
