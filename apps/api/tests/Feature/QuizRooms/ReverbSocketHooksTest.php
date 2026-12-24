<?php

declare(strict_types=1);

use App\Domains\QuizRooms\Support\IdleSocketSweep;
use App\Domains\QuizRooms\Support\SocketErrorLogger;
use App\Domains\QuizRooms\Support\SocketRateLimitCleanup;
use Illuminate\Console\Events\CommandStarting;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Laravel\Reverb\Contracts\Logger;
use React\EventLoop\Loop;
use React\EventLoop\LoopInterface;
use Symfony\Component\Console\Input\ArrayInput;
use Symfony\Component\Console\Output\NullOutput;

/*
| Quiz rooms socket (ADR 0152, review fixes): what the reverb process logs and cleans up. Reverb's own logger is
| replaced by ours, and reverb:start gets a startup check and a cache cleanup timer. No socket is opened and no loop runs:
| the React loop is replaced by a mock for the timer tests, and the original loop is put back afterwards.
*/

/** Fires the console event the way Artisan does before it runs a command. */
function fireCommandStarting(string $command): void
{
    event(new CommandStarting($command, new ArrayInput([]), new NullOutput));
}

/**
 * Runs the callback with React's loop replaced by a mock that accepts timers, then puts the real loop back.
 */
function withMockedReactLoop(Closure $callback): void
{
    $original = Loop::get();
    $loop = Mockery::mock(LoopInterface::class);
    $loop->shouldReceive('addPeriodicTimer')->andReturnNull();

    Loop::set($loop);

    try {
        $callback();
    } finally {
        Loop::set($original);
    }
}

beforeEach(function (): void {
    config([
        'broadcasting.connections.reverb.app_id' => 'test-app-id',
        'broadcasting.connections.reverb.key' => 'test-app-key',
        'broadcasting.connections.reverb.secret' => 'test-app-secret',
    ]);
});

it('the container resolves reverb\'s logger to our socket logger', function (): void {
    expect(app(Logger::class))->toBeInstanceOf(SocketErrorLogger::class);
});

it('writes a reverb error to the log with the quiz socket prefix', function (): void {
    Log::spy();

    app(Logger::class)->error('Something broke');

    Log::shouldHaveReceived('error')->with('Quiz socket: Something broke')->once();
});

it('logs nothing for info, message and line, so phone messages never reach the log', function (): void {
    Log::spy();

    $logger = app(Logger::class);
    $logger->info('Message Received', '123.456');
    $logger->message('{"event":"pusher:subscribe","data":{"auth":"secret"}}');
    $logger->line(2);

    foreach (['emergency', 'alert', 'critical', 'error', 'warning', 'notice', 'info', 'debug', 'log'] as $level) {
        Log::shouldNotHaveReceived($level);
    }
});

it('names the missing reverb variables when reverb:start begins, and never prints a value', function (): void {
    Log::spy();
    withMockedReactLoop(fn () => fireCommandStarting('reverb:start'));
    config([
        'broadcasting.connections.reverb.app_id' => null,
        'broadcasting.connections.reverb.key' => 'KEY-VALUE-DO-NOT-LOG',
        'broadcasting.connections.reverb.secret' => 'SECRET-VALUE-DO-NOT-LOG',
    ]);

    withMockedReactLoop(fn () => fireCommandStarting('reverb:start'));

    Log::shouldHaveReceived('error')
        ->withArgs(fn (string $message): bool => str_contains($message, 'REVERB_APP_ID')
            && ! str_contains($message, 'REVERB_APP_KEY')
            && ! str_contains($message, 'KEY-VALUE-DO-NOT-LOG')
            && ! str_contains($message, 'SECRET-VALUE-DO-NOT-LOG'))
        ->once();
});

it('logs nothing at reverb:start when all three keys are set', function (): void {
    Log::spy();

    withMockedReactLoop(fn () => fireCommandStarting('reverb:start'));

    Log::shouldNotHaveReceived('error');
});

it('schedules one array store flush every 600 seconds when reverb:start begins', function (): void {
    $original = Loop::get();
    $loop = Mockery::mock(LoopInterface::class);
    $flush = null;

    Loop::set($loop);

    try {
        $loop->shouldReceive('addPeriodicTimer')
            ->once()
            ->with(SocketRateLimitCleanup::INTERVAL_SECONDS, Mockery::type('callable'))
            ->andReturnUsing(function (float $interval, callable $callback) use (&$flush): null {
                $flush = $callback;

                return null;
            });
        $loop->shouldReceive('addPeriodicTimer')
            ->once()
            ->with(IdleSocketSweep::INTERVAL_SECONDS, Mockery::type('callable'))
            ->andReturnNull();

        fireCommandStarting('reverb:start');
    } finally {
        Loop::set($original);
    }

    expect($flush)->toBeCallable()
        ->and(SocketRateLimitCleanup::INTERVAL_SECONDS)->toBe(600);
});

it('the scheduled flush empties the array store', function (): void {
    $original = Loop::get();
    $loop = Mockery::mock(LoopInterface::class);
    $flush = null;

    Loop::set($loop);

    try {
        // The listener schedules two timers now (the flush and the idle socket sweep); this test takes the flush's.
        $loop->shouldReceive('addPeriodicTimer')
            ->andReturnUsing(function (float $interval, callable $callback) use (&$flush): null {
                if ($interval === (float) SocketRateLimitCleanup::INTERVAL_SECONDS) {
                    $flush = $callback;
                }

                return null;
            });

        fireCommandStarting('reverb:start');
    } finally {
        Loop::set($original);
    }

    Cache::store('array')->put('reverb:message:123.456', 42, 60);
    Cache::store('array')->put('reverb:message:123.456:timer', 1, 60);

    $flush();

    expect(Cache::store('array')->get('reverb:message:123.456'))->toBeNull()
        ->and(Cache::store('array')->get('reverb:message:123.456:timer'))->toBeNull();
});

it('does not schedule the flush for any other command', function (string $command): void {
    $original = Loop::get();
    $loop = Mockery::mock(LoopInterface::class);
    $loop->shouldNotReceive('addPeriodicTimer');

    Loop::set($loop);

    try {
        fireCommandStarting($command);
    } finally {
        Loop::set($original);
    }
})->with(['queue:work', 'schedule:run', 'horizon', 'serve']);
