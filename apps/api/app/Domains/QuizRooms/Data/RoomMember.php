<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use App\Domains\QuizRooms\Enums\RoomIcon;
use App\Domains\QuizRooms\Enums\RoomTeam;
use Spatie\LaravelData\Data;

/**
 * One seat in a room. The phone and the token are kept as SHA-256 hashes only (contract §3). `lastSeenMs` is the last
 * authenticated request; `offlineSinceMs` is set while the seat is offline. `away` is set when the phone said that its app went
 * to the background: only its next request brings it back, never a socket that is still open.
 */
final class RoomMember extends Data
{
    public function __construct(
        public int $seat,
        public RoomIcon $icon,
        public ?string $name,
        public ?RoomTeam $team,
        public bool $ready,
        public bool $online,
        public int $lastSeenMs,
        public ?int $offlineSinceMs,
        public string $phoneHash,
        public string $tokenHash,
        public bool $away = false,
    ) {}

    /**
     * @return array{seat: int, icon: string, name: ?string, team: ?string, ready: bool, online: bool, last_seen_ms: int, offline_since_ms: ?int, phone_hash: string, token_hash: string, away: bool}
     */
    public function toStorage(): array
    {
        return [
            'seat' => $this->seat,
            'icon' => $this->icon->value,
            'name' => $this->name,
            'team' => $this->team?->value,
            'ready' => $this->ready,
            'online' => $this->online,
            'last_seen_ms' => $this->lastSeenMs,
            'offline_since_ms' => $this->offlineSinceMs,
            'phone_hash' => $this->phoneHash,
            'token_hash' => $this->tokenHash,
            'away' => $this->away,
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
            name: self::nullableString($data['name']),
            team: is_string($data['team']) ? RoomTeam::from($data['team']) : null,
            ready: (bool) $data['ready'],
            online: (bool) $data['online'],
            lastSeenMs: (int) $data['last_seen_ms'],
            offlineSinceMs: is_int($data['offline_since_ms']) ? $data['offline_since_ms'] : null,
            phoneHash: (string) $data['phone_hash'],
            tokenHash: (string) $data['token_hash'],
            away: (bool) ($data['away'] ?? false),
        );
    }

    public static function nullableString(mixed $value): ?string
    {
        return is_string($value) ? $value : null;
    }
}
