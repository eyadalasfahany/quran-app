<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use App\Domains\QuizRooms\Enums\AttemptStatus;
use Spatie\LaravelData\Data;

/**
 * One player's attempt as the player sees it now (contract §6). The question is sent only while it is open or closed, and
 * the reveal only once it is closed. `ranking` is never here: it belongs to the whole challenge.
 */
final class ChallengeAttempt extends Data
{
    public function __construct(
        public int $seat,
        public AttemptStatus $status,
        public int $score,
        public int $answerMs,
        public int $questionIndex,
        public int $startsAtMs,
        public int $closesAtMs,
        public ?GameQuestion $question,
        public ?ChallengeReveal $reveal,
    ) {}
}
