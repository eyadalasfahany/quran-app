<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/**
 * One challenge, as its one Redis document holds it (contract §6): the ten questions chosen at creation, the players and
 * their attempts. `version` rises with every change, so a compare-and-set never matches an older copy.
 */
final class ChallengeState extends Data
{
    /**
     * @param  list<GameQuestion>  $questions
     * @param  list<ChallengePlayer>  $players  In seat order; seat 1 is the host.
     */
    public function __construct(
        public string $id,
        public string $code,
        public string $inviteKey,
        public int $createdAtMs,
        public int $expiresAtMs,
        public int $seconds,
        public int $playerLimit,
        public int $version,
        public int $nextSeat,
        public array $questions,
        public array $players,
    ) {}

    /** The host is always in seat 1: the creator, who never leaves. */
    public function host(): ChallengePlayer
    {
        return $this->playerBySeat(1) ?? throw new \LogicException('A challenge always has its host in seat 1.');
    }

    public function playerBySeat(int $seat): ?ChallengePlayer
    {
        foreach ($this->players as $player) {
            if ($player->seat === $seat) {
                return $player;
            }
        }

        return null;
    }

    public function playerByTokenHash(string $hash): ?ChallengePlayer
    {
        foreach ($this->players as $player) {
            if (hash_equals($player->tokenHash, $hash)) {
                return $player;
            }
        }

        return null;
    }

    public function playerByPhoneHash(string $hash): ?ChallengePlayer
    {
        foreach ($this->players as $player) {
            if ($player->phoneHash === $hash) {
                return $player;
            }
        }

        return null;
    }

    /**
     * @return array<string, mixed>
     */
    public function toStorage(): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'invite_key' => $this->inviteKey,
            'created_at_ms' => $this->createdAtMs,
            'expires_at_ms' => $this->expiresAtMs,
            'seconds' => $this->seconds,
            'player_limit' => $this->playerLimit,
            'version' => $this->version,
            'next_seat' => $this->nextSeat,
            'questions' => array_map(static fn (GameQuestion $question): array => $question->toStorage(), $this->questions),
            'players' => array_map(static fn (ChallengePlayer $player): array => $player->toStorage(), $this->players),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromStorage(array $data): self
    {
        return new self(
            id: (string) $data['id'],
            code: (string) $data['code'],
            inviteKey: (string) $data['invite_key'],
            createdAtMs: (int) $data['created_at_ms'],
            expiresAtMs: (int) $data['expires_at_ms'],
            seconds: (int) $data['seconds'],
            playerLimit: (int) $data['player_limit'],
            version: (int) $data['version'],
            nextSeat: (int) $data['next_seat'],
            questions: array_map(static fn (array $question): GameQuestion => GameQuestion::fromStorage($question), array_values((array) $data['questions'])),
            players: array_map(static fn (array $player): ChallengePlayer => ChallengePlayer::fromStorage($player), array_values((array) $data['players'])),
        );
    }
}
