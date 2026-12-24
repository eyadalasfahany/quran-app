<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use App\Domains\QuizRooms\Enums\RoomIcon;
use App\Domains\QuizRooms\Enums\RoomTeam;
use Spatie\LaravelData\Data;

/** A PATCH of one's own seat: each field counts only when its `has` flag is set (contract §3). */
final class MemberChanges extends Data
{
    public function __construct(
        public bool $hasIcon = false,
        public ?RoomIcon $icon = null,
        public bool $hasName = false,
        public ?string $name = null,
        public bool $hasTeam = false,
        public ?RoomTeam $team = null,
        public bool $hasReady = false,
        public bool $ready = false,
    ) {}
}
