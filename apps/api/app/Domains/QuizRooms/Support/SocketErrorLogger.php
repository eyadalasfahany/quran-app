<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Support;

use Illuminate\Support\Facades\Log;
use Laravel\Reverb\Contracts\Logger;

/**
 * Reverb's logger for the quiz socket (ADR 0152). Reverb binds a null logger, which hides why the server stops,
 * so errors go to Laravel's log. Everything else is dropped: info and line are noise, and message() would log
 * what phones send.
 */
final class SocketErrorLogger implements Logger
{
    public function info(string $title, ?string $message = null): void {}

    public function error(string $message): void
    {
        Log::error('Quiz socket: '.$message);
    }

    public function message(string $message): void {}

    public function line(int $lines = 1): void {}
}
