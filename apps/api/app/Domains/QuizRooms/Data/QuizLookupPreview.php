<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use App\Domains\QuizRooms\Enums\QuizTargetKind;
use Spatie\LaravelData\Data;

/** The answer of preview: a room or a challenge, whichever the code or invite key names (contract §3, §6). */
final class QuizLookupPreview extends Data
{
    public function __construct(
        public QuizTargetKind $kind,
        public ?RoomPreview $room,
        public ?ChallengePreview $challenge,
    ) {}
}
