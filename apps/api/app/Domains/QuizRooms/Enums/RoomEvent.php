<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Enums;

/** The socket events a room sends (contract §4). */
enum RoomEvent: string
{
    case Room = 'room';
    case Moved = 'moved';
    case Answered = 'answered';
    case Closed = 'closed';
}
