<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Enums;

/** Why a room was deleted (contract §4, the closed event). */
enum CloseReason: string
{
    case Host = 'host';
    case Idle = 'idle';
    case Empty = 'empty';
}
