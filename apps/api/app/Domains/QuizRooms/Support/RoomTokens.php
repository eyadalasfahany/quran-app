<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Support;

/**
 * Member tokens and phone ids (contract §3). A token is 64 hex characters from random bytes; the server keeps only its
 * SHA-256. The phone id is kept as its SHA-256 too.
 */
final class RoomTokens
{
    public static function newToken(): string
    {
        return bin2hex(random_bytes(32));
    }

    public static function hash(string $value): string
    {
        return hash('sha256', $value);
    }

    public static function newInviteKey(): string
    {
        return bin2hex(random_bytes(16));
    }

    public static function newCode(): string
    {
        return (string) random_int(100000, 999999);
    }
}
