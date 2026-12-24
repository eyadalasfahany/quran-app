<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/** One player's line in a reveal. `position` and `answerMs` are null when there was no answer (contract §2). */
final class RevealRow extends Data
{
    public function __construct(
        public int $seat,
        public ?int $position,
        public bool $correct,
        public bool $scored,
        public ?int $answerMs,
    ) {}

    /**
     * @return array{seat: int, position: ?int, correct: bool, scored: bool, answer_ms: ?int}
     */
    public function toStorage(): array
    {
        return ['seat' => $this->seat, 'position' => $this->position, 'correct' => $this->correct, 'scored' => $this->scored, 'answer_ms' => $this->answerMs];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromStorage(array $data): self
    {
        return new self(
            seat: (int) $data['seat'],
            position: is_int($data['position']) ? $data['position'] : null,
            correct: (bool) $data['correct'],
            scored: (bool) $data['scored'],
            answerMs: is_int($data['answer_ms']) ? $data['answer_ms'] : null,
        );
    }
}
