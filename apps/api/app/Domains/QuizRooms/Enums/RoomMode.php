<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Enums;

/** «ضد الوقت» (timed: every right answer scores) or «الأسرع» (fastest: the first right answer scores). */
enum RoomMode: string
{
    case Timed = 'timed';
    case Fastest = 'fastest';
}
