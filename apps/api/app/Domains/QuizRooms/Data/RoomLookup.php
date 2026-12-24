<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/**
 * How a would-be member names the room: exactly one of the code, the public room id or the invite key (contract §3).
 * `ip` is the caller's address, for the wrong-code limit.
 */
final class RoomLookup extends Data
{
    public function __construct(
        public ?string $code,
        public ?string $roomId,
        public ?string $inviteKey,
        public string $ip,
    ) {}
}
