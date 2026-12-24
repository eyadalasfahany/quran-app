<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Enums;

/** Who can find the room: by its code and link only, or from the public list (contract §2). */
enum RoomVisibility: string
{
    case Private = 'private';
    case Public = 'public';
}
