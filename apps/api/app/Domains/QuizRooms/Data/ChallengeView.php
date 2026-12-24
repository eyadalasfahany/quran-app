<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/**
 * The answer to every challenge request: the caller's attempt, the challenge, and the ranking once the attempt is finished.
 * `token` is set only by create and join (contract §6).
 */
final class ChallengeView extends Data
{
    public function __construct(
        public ?string $token,
        public int $nowMs,
        public ChallengeState $challenge,
        public ChallengeAttempt $attempt,
        /** @var list<RankRow>|null */
        public ?array $ranking,
    ) {}
}
