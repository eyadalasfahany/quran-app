<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Console;

use App\Domains\QuizRooms\Services\QuizRoomClock;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Sleep;
use Throwable;

/**
 * The quiz rooms clock (contract §5, plan §3): every 50 ms it moves the rooms whose deadline has come on, then broadcasts.
 * It stops cleanly on SIGTERM or SIGINT, and exits 0 when its memory passes the limit so supervisord starts it again.
 * `--once` runs one pass and exits (for tests and the deploy check).
 */
final class RunRoomsClockCommand extends Command
{
    protected $signature = 'quiz:run-rooms {--once : Run one pass and exit (hidden, for tests)} {--memory-limit=} ';

    protected $description = 'Move the quiz rooms on: question closes, reveals, next questions and idle rooms.';

    protected $hidden = true;

    private bool $stopping = false;

    public function handle(QuizRoomClock $clock): int
    {
        if ($this->option('once')) {
            $clock->tick();

            return self::SUCCESS;
        }

        $this->trap([SIGTERM, SIGINT], function (): void {
            $this->stopping = true;
        });

        $tickMicroseconds = (int) config('quiz_rooms.clock.tick_us');
        $memoryLimit = $this->memoryLimitBytes();

        while (! $this->stopping) {
            try {
                $clock->tick();
            } catch (Throwable $exception) {
                // Redis is away: wait and go on. Leaving would let supervisord give up after a few quick exits, and every
                // game would stand still until the next deploy.
                Log::error('Quiz clock: a pass failed.', ['error' => $exception::class]);
                Sleep::usleep((int) config('quiz_rooms.clock.retry_ms') * 1000);
            }

            if (memory_get_usage(true) > $memoryLimit) {
                return self::SUCCESS;
            }

            Sleep::usleep($tickMicroseconds);
        }

        return self::SUCCESS;
    }

    private function memoryLimitBytes(): int
    {
        $option = $this->option('memory-limit');

        $megabytes = is_numeric($option) ? (int) $option : (int) config('quiz_rooms.clock.memory_limit_mb');

        return $megabytes * 1024 * 1024;
    }
}
