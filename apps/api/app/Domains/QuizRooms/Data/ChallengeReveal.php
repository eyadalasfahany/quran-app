<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/** What a closed question showed: the right position and my own answer (contract §6). */
final class ChallengeReveal extends Data
{
    public function __construct(
        public int $rightPosition,
        public ?int $position,
        public bool $correct,
    ) {}
}
