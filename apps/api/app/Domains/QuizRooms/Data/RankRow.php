<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use App\Domains\QuizRooms\Enums\RoomIcon;
use App\Domains\QuizRooms\Enums\RoomTeam;
use Spatie\LaravelData\Data;

/** One line of the ranking. Ties share a rank (1, 1, 3). */
final class RankRow extends Data
{
    public function __construct(
        public int $rank,
        public int $seat,
        public RoomIcon $icon,
        public ?string $name,
        public ?RoomTeam $team,
        public int $score,
        public int $answerMs,
    ) {}

    /**
     * @return array{rank: int, seat: int, icon: string, name: ?string, team: ?string, score: int, answer_ms: int}
     */
    public function toStorage(): array
    {
        return [
            'rank' => $this->rank,
            'seat' => $this->seat,
            'icon' => $this->icon->value,
            'name' => $this->name,
            'team' => $this->team?->value,
            'score' => $this->score,
            'answer_ms' => $this->answerMs,
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromStorage(array $data): self
    {
        return new self(
            rank: (int) $data['rank'],
            seat: (int) $data['seat'],
            icon: RoomIcon::from((string) $data['icon']),
            name: RoomMember::nullableString($data['name']),
            team: is_string($data['team']) ? RoomTeam::from($data['team']) : null,
            score: (int) $data['score'],
            answerMs: (int) $data['answer_ms'],
        );
    }
}
