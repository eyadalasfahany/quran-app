<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Requests;

use App\Domains\QuizRooms\Data\RoomLookup;

/**
 * Exactly one of code, room id and invite key (contract §3).
 */
trait ValidatesRoomLookup
{
    /**
     * @return array<string, mixed>
     */
    protected function lookupRules(): array
    {
        return [
            'code' => ['required_without_all:room_id,invite_key', 'prohibits:room_id,invite_key', 'string', 'regex:/\A\d{6}\z/'],
            'room_id' => ['required_without_all:code,invite_key', 'prohibits:code,invite_key', 'string', 'regex:/\A[0-9a-z]{26}\z/'],
            'invite_key' => ['required_without_all:code,room_id', 'prohibits:code,room_id', 'string', 'regex:/\A[0-9a-f]{32}\z/'],
        ];
    }

    protected function lookup(): RoomLookup
    {
        /** @var array{code?: ?string, room_id?: ?string, invite_key?: ?string} $validated */
        $validated = $this->validated();

        return new RoomLookup(
            code: $validated['code'] ?? null,
            roomId: $validated['room_id'] ?? null,
            inviteKey: $validated['invite_key'] ?? null,
            ip: (string) $this->ip(),
        );
    }
}
