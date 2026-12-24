<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use App\Domains\QuizRooms\Enums\RoomDifficulty;
use App\Domains\QuizRooms\Enums\RoomMode;
use Spatie\LaravelData\Data;

/** The options a creator sets in the lobby (contract §2, plan §2). `categories` empty means all. */
final class RoomOptions extends Data
{
    /**
     * @param  list<string>  $categories
     */
    public function __construct(
        public RoomMode $mode,
        public bool $teams,
        public int $seconds,
        public int $questionCount,
        public int $memberLimit,
        public array $categories,
        public RoomDifficulty $difficulty,
    ) {}

    /** A team holds half of the room's limit, rounded up (plan §2). */
    public function teamCapacity(): int
    {
        return intdiv($this->memberLimit + 1, 2);
    }

    public function equals(self $other): bool
    {
        return $this->toStorage() === $other->toStorage();
    }

    /**
     * @return array{mode: string, teams: bool, seconds: int, question_count: int, member_limit: int, categories: list<string>, difficulty: string}
     */
    public function toStorage(): array
    {
        return [
            'mode' => $this->mode->value,
            'teams' => $this->teams,
            'seconds' => $this->seconds,
            'question_count' => $this->questionCount,
            'member_limit' => $this->memberLimit,
            'categories' => $this->categories,
            'difficulty' => $this->difficulty->value,
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromStorage(array $data): self
    {
        return new self(
            mode: RoomMode::from((string) $data['mode']),
            teams: (bool) $data['teams'],
            seconds: (int) $data['seconds'],
            questionCount: (int) $data['question_count'],
            memberLimit: (int) $data['member_limit'],
            categories: array_values(array_map(strval(...), (array) $data['categories'])),
            difficulty: RoomDifficulty::from((string) $data['difficulty']),
        );
    }
}
