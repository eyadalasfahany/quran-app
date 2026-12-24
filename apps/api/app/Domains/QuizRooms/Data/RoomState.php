<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use App\Domains\QuizRooms\Enums\RoomStatus;
use App\Domains\QuizRooms\Enums\RoomVisibility;
use Spatie\LaravelData\Data;

/**
 * The whole room, one JSON document in Redis (plan §3, contract §2). The engine changes it in place; every change is made on
 * a copy read from Redis, so a retried change starts from the stored state again.
 */
final class RoomState extends Data
{
    /**
     * @param  list<RoomMember>  $members
     * @param  list<string>  $removedPhoneHashes
     * @param  list<string>  $playedKeys
     */
    public function __construct(
        public string $id,
        public int $seq,
        public RoomVisibility $visibility,
        public ?string $code,
        public string $inviteKey,
        public int $channelNumber,
        public RoomStatus $status,
        public RoomOptions $options,
        public int $hostSeat,
        public int $creatorSeat,
        public int $nextSeat,
        public int $gamesPlayed,
        public int $createdAtMs,
        public int $hostActionAtMs,
        public ?int $aloneSinceMs,
        public int $presenceCheckedAtMs,
        public array $members,
        public array $removedPhoneHashes,
        public array $playedKeys,
        public ?RoomGame $game,
        public ?RoomResults $results,
    ) {}

    public function channel(): string
    {
        return 'presence-quiz-room.'.$this->id.'.'.$this->channelNumber;
    }

    public function memberBySeat(int $seat): ?RoomMember
    {
        foreach ($this->members as $member) {
            if ($member->seat === $seat) {
                return $member;
            }
        }

        return null;
    }

    public function memberByTokenHash(string $tokenHash): ?RoomMember
    {
        foreach ($this->members as $member) {
            if (hash_equals($member->tokenHash, $tokenHash)) {
                return $member;
            }
        }

        return null;
    }

    public function memberByPhoneHash(string $phoneHash): ?RoomMember
    {
        foreach ($this->members as $member) {
            if (hash_equals($member->phoneHash, $phoneHash)) {
                return $member;
            }
        }

        return null;
    }

    public function onlineCount(): int
    {
        return count(array_filter($this->members, static fn (RoomMember $member): bool => $member->online));
    }

    /**
     * @return list<RoomMember>
     */
    public function onlineMembers(): array
    {
        return array_values(array_filter($this->members, static fn (RoomMember $member): bool => $member->online));
    }

    public function isMemberRemoved(string $phoneHash): bool
    {
        foreach ($this->removedPhoneHashes as $hash) {
            if (hash_equals($hash, $phoneHash)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Members sorted by seat.
     *
     * @return list<RoomMember>
     */
    public function membersBySeat(): array
    {
        $members = $this->members;
        usort($members, static fn (RoomMember $a, RoomMember $b): int => $a->seat <=> $b->seat);

        return $members;
    }

    /**
     * @return array<string, mixed>
     */
    public function toStorage(): array
    {
        return [
            'id' => $this->id,
            'seq' => $this->seq,
            'visibility' => $this->visibility->value,
            'code' => $this->code,
            'invite_key' => $this->inviteKey,
            'channel_number' => $this->channelNumber,
            'status' => $this->status->value,
            'options' => $this->options->toStorage(),
            'host_seat' => $this->hostSeat,
            'creator_seat' => $this->creatorSeat,
            'next_seat' => $this->nextSeat,
            'games_played' => $this->gamesPlayed,
            'created_at_ms' => $this->createdAtMs,
            'host_action_at_ms' => $this->hostActionAtMs,
            'alone_since_ms' => $this->aloneSinceMs,
            'presence_checked_at_ms' => $this->presenceCheckedAtMs,
            'members' => array_map(static fn (RoomMember $member): array => $member->toStorage(), $this->members),
            'removed_phone_hashes' => $this->removedPhoneHashes,
            'played_keys' => $this->playedKeys,
            'game' => $this->game?->toStorage(),
            'results' => $this->results?->toStorage(),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromStorage(array $data): self
    {
        return new self(
            id: (string) $data['id'],
            seq: (int) $data['seq'],
            visibility: RoomVisibility::from((string) $data['visibility']),
            code: is_string($data['code']) ? $data['code'] : null,
            inviteKey: (string) $data['invite_key'],
            channelNumber: (int) $data['channel_number'],
            status: RoomStatus::from((string) $data['status']),
            options: RoomOptions::fromStorage((array) $data['options']),
            hostSeat: (int) $data['host_seat'],
            creatorSeat: (int) $data['creator_seat'],
            nextSeat: (int) $data['next_seat'],
            gamesPlayed: (int) $data['games_played'],
            createdAtMs: (int) $data['created_at_ms'],
            hostActionAtMs: (int) $data['host_action_at_ms'],
            aloneSinceMs: is_int($data['alone_since_ms']) ? $data['alone_since_ms'] : null,
            presenceCheckedAtMs: (int) $data['presence_checked_at_ms'],
            members: array_map(static fn (array $member): RoomMember => RoomMember::fromStorage($member), array_values((array) $data['members'])),
            removedPhoneHashes: array_values(array_map(strval(...), (array) $data['removed_phone_hashes'])),
            playedKeys: array_values(array_map(strval(...), (array) $data['played_keys'])),
            game: is_array($data['game'] ?? null) ? RoomGame::fromStorage($data['game']) : null,
            results: is_array($data['results'] ?? null) ? RoomResults::fromStorage($data['results']) : null,
        );
    }
}
