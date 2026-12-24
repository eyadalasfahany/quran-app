<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/** One team's total: `points` (right answers in timed, points in fastest) and the whole-percent share shown (contract §2). */
final class TeamScore extends Data
{
    public function __construct(
        public int $points,
        public int $percent,
    ) {}

    /**
     * @return array{points: int, percent: int}
     */
    public function toStorage(): array
    {
        return ['points' => $this->points, 'percent' => $this->percent];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromStorage(array $data): self
    {
        return new self(points: (int) $data['points'], percent: (int) $data['percent']);
    }
}
