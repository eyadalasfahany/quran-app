<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Console;

use App\Domains\QuizRooms\Events\SocketTestMessage;
use Illuminate\Console\Command;
use Illuminate\Support\Sleep;
use Throwable;

/**
 * Proves the quiz rooms socket (ADR 0150, step R1): publishes numbered test messages through the reverb connection.
 * Run it in the Railway shell; open the socket in a phone or a browser to watch them arrive.
 */
final class QuizSocketTestCommand extends Command
{
    private const MIN_COUNT = 1;

    private const MAX_COUNT = 1000;

    private const MIN_INTERVAL_MS = 50;

    private const MAX_INTERVAL_MS = 5000;

    protected $signature = 'quiz:socket-test
        {--count=100 : How many messages to send (1 to 1000)}
        {--interval=200 : Milliseconds between messages (50 to 5000)}';

    protected $description = 'Send numbered test messages to the quiz rooms socket (channel quiz-socket-test, event socket.test).';

    public function handle(): int
    {
        $count = $this->boundedOption('count', self::MIN_COUNT, self::MAX_COUNT);
        $interval = $this->boundedOption('interval', self::MIN_INTERVAL_MS, self::MAX_INTERVAL_MS);

        if ($count === null || $interval === null) {
            $this->error(sprintf(
                '--count must be a whole number from %d to %d and --interval from %d to %d (milliseconds).',
                self::MIN_COUNT,
                self::MAX_COUNT,
                self::MIN_INTERVAL_MS,
                self::MAX_INTERVAL_MS,
            ));

            return self::FAILURE;
        }

        if (! $this->reverbIsConfigured()) {
            $this->error('The quiz socket keys are not set. Set REVERB_APP_ID, REVERB_APP_KEY and REVERB_APP_SECRET (docs/runbooks/railway-release.md, «Quiz rooms socket»).');

            return self::FAILURE;
        }

        for ($n = 1; $n <= $count; $n++) {
            try {
                SocketTestMessage::dispatch($n, $count, $this->nowInMilliseconds());
            } catch (Throwable) {
                // The exception text can carry the connection's details, so only the fixed message is printed.
                $this->error(sprintf(
                    'Reverb cannot be reached on %s:%s, so message %d of %d was not sent. Check that the reverb program is running (container logs).',
                    $this->reverbHost(),
                    $this->reverbPort(),
                    $n,
                    $count,
                ));

                return self::FAILURE;
            }

            if ($n < $count) {
                Sleep::for($interval)->milliseconds();
            }
        }

        $this->info(sprintf('Sent %d test messages on %s, event %s, every %d ms.', $count, SocketTestMessage::CHANNEL, SocketTestMessage::EVENT, $interval));

        return self::SUCCESS;
    }

    /** Reads an integer option; null when it is not a whole number in the range. */
    private function boundedOption(string $name, int $min, int $max): ?int
    {
        $value = $this->option($name);

        // The shell always passes a string; Artisan::call() may pass the integer itself.
        $text = is_int($value) ? (string) $value : $value;

        if (! is_string($text) || filter_var($text, FILTER_VALIDATE_INT, [
            'options' => ['min_range' => $min, 'max_range' => $max],
        ]) === false) {
            return null;
        }

        return (int) $text;
    }

    private function reverbIsConfigured(): bool
    {
        foreach (['app_id', 'key', 'secret'] as $setting) {
            $value = config('broadcasting.connections.reverb.'.$setting);

            if (! is_string($value) || $value === '') {
                return false;
            }
        }

        return true;
    }

    private function reverbHost(): string
    {
        return (string) config('broadcasting.connections.reverb.options.host', '127.0.0.1');
    }

    private function reverbPort(): string
    {
        return (string) config('broadcasting.connections.reverb.options.port', '8081');
    }

    private function nowInMilliseconds(): int
    {
        return (int) floor(microtime(true) * 1000);
    }
}
