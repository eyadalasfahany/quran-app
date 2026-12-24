<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use App\Domains\QuizRooms\Enums\RoomTeam;
use Spatie\LaravelData\Data;

/** The finished game's ranking and winner, computed once when the last question closes (contract §2). */
final class RoomResults extends Data
{
    /**
     * @param  list<RankRow>  $ranking
     * @param  list<int>  $winnerSeats
     */
    public function __construct(
        public array $ranking,
        public array $winnerSeats,
        public ?RoomTeam $winningTeam,
        public ?TeamScores $teamScores,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function toStorage(): array
    {
        return [
            'ranking' => array_map(static fn (RankRow $row): array => $row->toStorage(), $this->ranking),
            'winner_seats' => $this->winnerSeats,
            'winning_team' => $this->winningTeam?->value,
            'team_scores' => $this->teamScores?->toStorage(),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromStorage(array $data): self
    {
        return new self(
            ranking: array_map(static fn (array $row): RankRow => RankRow::fromStorage($row), array_values((array) $data['ranking'])),
            winnerSeats: array_values(array_map(intval(...), (array) $data['winner_seats'])),
            winningTeam: is_string($data['winning_team'] ?? null) ? RoomTeam::from((string) $data['winning_team']) : null,
            teamScores: is_array($data['team_scores'] ?? null) ? TeamScores::fromStorage($data['team_scores']) : null,
        );
    }
}
