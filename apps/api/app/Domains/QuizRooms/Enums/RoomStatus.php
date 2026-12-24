<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Enums;

/** Where the room is: waiting, a question open, the answers shown, or the results (contract §2). */
enum RoomStatus: string
{
    case Lobby = 'lobby';
    case Question = 'question';
    case Reveal = 'reveal';
    case Finished = 'finished';
}
