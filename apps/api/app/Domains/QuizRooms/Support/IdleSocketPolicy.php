<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Support;

/**
 * Decides which open socket connections the reverb process closes (plan R1b). Pure: no Reverb, no clock, no I/O.
 *
 * A connection subscribed to a quiz room is never closed here: the room's members hold those places. Any other connection
 * is closed once it is older than the grace time. The test channel gets a longer grace so a manual check can run.
 */
final class IdleSocketPolicy
{
    public const ROOM_CHANNEL_PREFIX = 'presence-quiz-room.';

    public const TEST_CHANNEL = 'quiz-socket-test';

    /**
     * @param  array<int, string>  $channels  the channels the connection is subscribed to
     */
    public static function shouldClose(float $ageSeconds, array $channels, int $idleSeconds, int $testSeconds): bool
    {
        foreach ($channels as $channel) {
            if (str_starts_with($channel, self::ROOM_CHANNEL_PREFIX)) {
                return false;
            }
        }

        $grace = in_array(self::TEST_CHANNEL, $channels, true) ? $testSeconds : $idleSeconds;

        return $ageSeconds > $grace;
    }
}
