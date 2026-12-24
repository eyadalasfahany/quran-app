<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/** Both teams' totals, present only in a game with teams (contract §2). */
final class TeamScores extends Data
{
    public function __construct(
        public TeamScore $green,
        public TeamScore $gold,
    ) {}

    /**
     * @return array{green: array{points: int, percent: int}, gold: array{points: int, percent: int}}
     */
    public function toStorage(): array
    {
        return ['green' => $this->green->toStorage(), 'gold' => $this->gold->toStorage()];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromStorage(array $data): self
    {
        return new self(
            green: TeamScore::fromStorage((array) $data['green']),
            gold: TeamScore::fromStorage((array) $data['gold']),
        );
    }
}
