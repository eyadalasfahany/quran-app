<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Support;

/** A typed name, kept as the rules keep it for rooms and challenges alike (plan §2). */
final class PlayerName
{
    /**
     * Strips control characters, collapses whitespace, trims, and keeps at most `$maxLength` characters. Null when nothing is left.
     */
    public static function normalize(?string $name, int $maxLength): ?string
    {
        if ($name === null) {
            return null;
        }

        $collapsed = preg_replace('/\s+/u', ' ', $name) ?? '';
        $printable = preg_replace('/\p{Cc}/u', '', $collapsed) ?? '';
        $trimmed = trim($printable);

        if ($trimmed === '') {
            return null;
        }

        return trim(mb_substr($trimmed, 0, $maxLength));
    }
}
