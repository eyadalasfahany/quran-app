<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Support;

use Illuminate\Support\Facades\Log;
use Laravel\Reverb\Contracts\ApplicationProvider;
use Laravel\Reverb\Protocols\Pusher\ConnectionRegistry;
use React\EventLoop\LoopInterface;
use Throwable;

/**
 * Closes the idle sockets in the reverb process every 15 seconds (plan R1b), so the 900 places are held only by members.
 *
 * It reads Reverb's connection registry and asks IdleSocketPolicy what to close. It never throws into the event loop: a
 * failure is logged by its class name only and the next pass tries again.
 */
final class IdleSocketSweep
{
    public const INTERVAL_SECONDS = 15;

    public const IDLE_SECONDS = 30;

    public const TEST_SECONDS = 300;

    /** @var array<string, float> when each open connection was first seen, by socket id */
    private array $firstSeen = [];

    public static function schedule(LoopInterface $loop): void
    {
        $sweep = new self;

        $loop->addPeriodicTimer(self::INTERVAL_SECONDS, static function () use ($sweep): void {
            $sweep->sweep(microtime(true));
        });
    }

    /**
     * One pass at `$now` (seconds). Returns how many connections it closed.
     */
    public function sweep(float $now): int
    {
        try {
            $closed = 0;
            $seen = [];
            $registry = app(ConnectionRegistry::class);

            foreach (app(ApplicationProvider::class)->all() as $application) {
                foreach ($registry->for($application) as $socketId => $connection) {
                    $first = $this->firstSeen[$socketId] ?? $now;
                    $seen[$socketId] = $first;

                    if (! IdleSocketPolicy::shouldClose($now - $first, $connection->channels(), self::IDLE_SECONDS, self::TEST_SECONDS)) {
                        continue;
                    }

                    $connection->disconnect();
                    unset($seen[$socketId]);
                    $closed++;
                }
            }

            $this->firstSeen = $seen;

            return $closed;
        } catch (Throwable $exception) {
            Log::warning('Quiz socket: the idle sweep failed.', ['error' => $exception::class]);

            return 0;
        }
    }
}
