<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Support;

use Illuminate\Support\Facades\Cache;
use React\EventLoop\LoopInterface;

/**
 * Empties Reverb's array cache store on a timer, in the reverb process only (ADR 0152).
 *
 * The array store keeps an expired message-limit key until it is read, and each closed socket leaves two. Only the
 * per-socket message limiter uses that store in this process, so a flush at worst gives a connection a fresh minute of
 * its 100 messages.
 */
final class SocketRateLimitCleanup
{
    public const INTERVAL_SECONDS = 600;

    public static function schedule(LoopInterface $loop): void
    {
        $loop->addPeriodicTimer(self::INTERVAL_SECONDS, static function (): void {
            Cache::store('array')->flush();
        });
    }
}
