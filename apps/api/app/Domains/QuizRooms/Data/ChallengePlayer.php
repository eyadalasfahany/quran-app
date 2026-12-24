<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use App\Domains\QuizRooms\Enums\RoomIcon;
use Spatie\LaravelData\Data;

/**
 * One player's own attempt in a challenge (contract §6). `started` counts the questions started so far, and the times are
 * those of the last one. `answers` holds one entry for every closed question, in order.
 */
final class ChallengePlayer extends Data
{
    /**
     * @param  list<ChallengeAnswer>  $answers
     */
    public function __construct(
        public int $seat,
        public RoomIcon $icon,
        public ?string $name,
        public string $phoneHash,
        public string $tokenHash,
        public int $started,
        public int $startsAtMs,
        public int $closesAtMs,
        public array $answers,
    ) {}

    public function score(): int
    {
        return count(array_filter($this->answers, static fn (ChallengeAnswer $answer): bool => $answer->correct));
    }

    public function answerMs(): int
    {
        return array_sum(array_map(static fn (ChallengeAnswer $answer): int => $answer->answerMs, $this->answers));
    }

    /**
     * @return array{seat: int, icon: string, name: ?string, phone_hash: string, token_hash: string, started: int, starts_at_ms: int, closes_at_ms: int, answers: list<array{position: ?int, answer_ms: int, correct: bool}>}
     */
    public function toStorage(): array
    {
        return [
            'seat' => $this->seat,
            'icon' => $this->icon->value,
            'name' => $this->name,
            'phone_hash' => $this->phoneHash,
            'token_hash' => $this->tokenHash,
            'started' => $this->started,
            'starts_at_ms' => $this->startsAtMs,
            'closes_at_ms' => $this->closesAtMs,
            'answers' => array_map(static fn (ChallengeAnswer $answer): array => $answer->toStorage(), $this->answers),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromStorage(array $data): self
    {
        return new self(
            seat: (int) $data['seat'],
            icon: RoomIcon::from((string) $data['icon']),
            name: is_string($data['name']) ? $data['name'] : null,
            phoneHash: (string) $data['phone_hash'],
            tokenHash: (string) $data['token_hash'],
            started: (int) $data['started'],
            startsAtMs: (int) $data['starts_at_ms'],
            closesAtMs: (int) $data['closes_at_ms'],
            answers: array_map(
                static fn (array $answer): ChallengeAnswer => ChallengeAnswer::fromStorage($answer),
                array_values((array) $data['answers']),
            ),
        );
    }
}
