<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/** A player's answer to the current question. Answers are kept in the order they arrived (the first right one scores in fastest). */
final class GameAnswer extends Data
{
    public function __construct(
        public int $seat,
        public int $position,
        public int $answerMs,
        public bool $correct,
    ) {}

    /**
     * @return array{seat: int, position: int, answer_ms: int, correct: bool}
     */
    public function toStorage(): array
    {
        return ['seat' => $this->seat, 'position' => $this->position, 'answer_ms' => $this->answerMs, 'correct' => $this->correct];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromStorage(array $data): self
    {
        return new self(seat: (int) $data['seat'], position: (int) $data['position'], answerMs: (int) $data['answer_ms'], correct: (bool) $data['correct']);
    }
}
