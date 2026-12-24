<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/** What a question showed when it closed: the right position and one row per player (contract §2). */
final class GameReveal extends Data
{
    /**
     * @param  list<RevealRow>  $rows
     */
    public function __construct(
        public int $rightPosition,
        public array $rows,
    ) {}

    /**
     * @return array{right_position: int, rows: list<array{seat: int, position: ?int, correct: bool, scored: bool, answer_ms: ?int}>}
     */
    public function toStorage(): array
    {
        return [
            'right_position' => $this->rightPosition,
            'rows' => array_map(static fn (RevealRow $row): array => $row->toStorage(), $this->rows),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromStorage(array $data): self
    {
        return new self(
            rightPosition: (int) $data['right_position'],
            rows: array_map(static fn (array $row): RevealRow => RevealRow::fromStorage($row), array_values((array) $data['rows'])),
        );
    }
}
