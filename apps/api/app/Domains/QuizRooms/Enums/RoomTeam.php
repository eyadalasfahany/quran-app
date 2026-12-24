<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Enums;

/** The two teams, green first (contract §2). */
enum RoomTeam: string
{
    case Green = 'green';
    case Gold = 'gold';
}
