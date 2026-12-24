<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Enums;

/** The preview's state: open to join, full, or playing (contract §3). */
enum RoomAvailability: string
{
    case Open = 'open';
    case Full = 'full';
    case Playing = 'playing';
}
