<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Enums;

/** What creating a room in Redis reported: created, the code is taken (try another), or the room cap is full. */
enum InsertOutcome: string
{
    case Created = 'ok';
    case CodeTaken = 'code';
    case Busy = 'busy';
}
