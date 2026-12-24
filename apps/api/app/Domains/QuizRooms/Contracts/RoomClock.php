<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Contracts;

/** Unix time in milliseconds. Tests freeze it with Carbon::setTestNow (contract §1, plan §3). */
interface RoomClock
{
    public function nowMs(): int;
}
