<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/**
 * One closed question of a player's attempt. Its question index is its place in the list. `position` is null for a miss
 * with no choice (time ran out); `answer_ms` is the full time for every miss (contract §6).
 */
final class ChallengeAnswer extends Data
{
    public function __construct(
        public ?int $position,
        public int $answerMs,
        public bool $correct,
    ) {}

    /**
     * @return array{position: ?int, answer_ms: int, correct: bool}
     */
    public function toStorage(): array
    {
        return ['position' => $this->position, 'answer_ms' => $this->answerMs, 'correct' => $this->correct];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromStorage(array $data): self
    {
        return new self(
            position: is_int($data['position']) ? $data['position'] : null,
            answerMs: (int) $data['answer_ms'],
            correct: (bool) $data['correct'],
        );
    }
}
