<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use App\Domains\QuizRooms\Enums\RoomAvailability;
use App\Domains\QuizRooms\Enums\RoomIcon;
use Spatie\LaravelData\Data;

/** A challenge before joining: the host, the counts and whether it is full (contract §6). Nothing else is shown. */
final class ChallengePreview extends Data
{
    public function __construct(
        public string $id,
        public RoomIcon $hostIcon,
        public ?string $hostName,
        public int $playerCount,
        public int $playerLimit,
        public int $questionCount,
        public int $seconds,
        public RoomAvailability $state,
    ) {}
}
