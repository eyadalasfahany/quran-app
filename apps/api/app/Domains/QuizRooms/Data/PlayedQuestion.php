<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/** A question of the game that has closed, with what it showed. */
final class PlayedQuestion extends Data
{
    public function __construct(
        public int $index,
        public GameQuestion $question,
        public GameReveal $reveal,
    ) {}
}
