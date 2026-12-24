<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Support;

use JsonException;

/**
 * The value of a code or invite-key index (contract §3, §6): JSON `{kind, id}`, where kind is `room` or `challenge`. A code
 * is shared by rooms and challenges, so every reader checks the kind before it trusts the id.
 */
final class CodeIndex
{
    public const string KIND_ROOM = 'room';

    public const string KIND_CHALLENGE = 'challenge';

    public static function encode(string $kind, string $id): string
    {
        return json_encode(['kind' => $kind, 'id' => $id], JSON_THROW_ON_ERROR);
    }

    /**
     * @return array{kind: string, id: string}|null null when the value is not an index
     */
    public static function decode(string $raw): ?array
    {
        try {
            $index = json_decode($raw, true, 4, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return null;
        }

        if (! is_array($index) || ! is_string($index['kind'] ?? null) || ! is_string($index['id'] ?? null) || $index['id'] === '') {
            return null;
        }

        return ['kind' => $index['kind'], 'id' => $index['id']];
    }
}
