<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Support;

use App\Domains\QuizRooms\Contracts\RoomClock;
use Carbon\CarbonImmutable;

final class SystemRoomClock implements RoomClock
{
    public function nowMs(): int
    {
        return CarbonImmutable::now()->getTimestampMs();
    }
}
