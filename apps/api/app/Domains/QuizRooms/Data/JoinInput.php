<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use App\Domains\QuizRooms\Enums\RoomIcon;
use Spatie\LaravelData\Data;

/** Who joins or creates: the phone and token hashes, and the icon and name asked for (both optional). */
final class JoinInput extends Data
{
    public function __construct(
        public string $phoneHash,
        public string $tokenHash,
        public ?RoomIcon $icon,
        public ?string $name,
    ) {}
}
