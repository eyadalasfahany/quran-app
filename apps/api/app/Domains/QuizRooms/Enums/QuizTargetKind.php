<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Enums;

/** What a code or an invite key names: a room or a challenge (contract §3, §6). */
enum QuizTargetKind: string
{
    case Room = 'room';
    case Challenge = 'challenge';
}
