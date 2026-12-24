<?php

declare(strict_types=1);

use App\Domains\QuizRooms\Events\SocketTestMessage;
use Illuminate\Broadcasting\Broadcasters\NullBroadcaster;
use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Sleep;

/*
| Quiz rooms socket (ADR 0152, step R1). The reverb broadcaster is replaced by a recorder or a failing one, so no
| test opens a socket. Sleep is faked, so the interval is checked without waiting.
*/

/**
 * Replaces the reverb broadcaster with one that records what would be sent, or throws when $failure is set.
 *
 * @return ArrayObject<int, array{channels: array<int, string>, event: string, payload: array<string, mixed>}>
 */
function fakeReverbBroadcaster(?Throwable $failure = null): ArrayObject
{
    $sent = new ArrayObject;

    Broadcast::extend('reverb', fn (): NullBroadcaster => new class($sent, $failure) extends NullBroadcaster
    {
        /** @param ArrayObject<int, array{channels: array<int, string>, event: string, payload: array<string, mixed>}> $sent */
        public function __construct(private ArrayObject $sent, private ?Throwable $failure) {}

        public function broadcast(array $channels, $event, array $payload = []): void
        {
            if ($this->failure !== null) {
                throw $this->failure;
            }

            $this->sent->append([
                'channels' => array_map(static fn (Channel $channel): string => $channel->name, $channels),
                'event' => (string) $event,
                'payload' => $payload,
            ]);
        }
    });

    return $sent;
}

function configureReverbKeys(): void
{
    config([
        'broadcasting.connections.reverb.app_id' => 'test-app-id',
        'broadcasting.connections.reverb.key' => 'test-app-key',
        'broadcasting.connections.reverb.secret' => 'test-app-secret',
    ]);
}

beforeEach(function (): void {
    Sleep::fake();
    configureReverbKeys();
});

it('the event goes on the public channel quiz-socket-test with the event name socket.test', function (): void {
    $message = new SocketTestMessage(1, 3, 1_700_000_000_000);

    expect($message->broadcastOn())->toHaveCount(1)
        ->and($message->broadcastOn()[0])->toBeInstanceOf(Channel::class)
        ->and($message->broadcastOn()[0]->name)->toBe('quiz-socket-test')
        ->and($message->broadcastAs())->toBe('socket.test')
        ->and($message->broadcastWith())->toBe([
            'n' => 1,
            'count' => 3,
            'sent_at_ms' => 1_700_000_000_000,
        ]);
});

it('the event is sent through the reverb connection and runs now, not queued', function (): void {
    expect((new SocketTestMessage(1, 1, 0))->broadcastConnections())->toBe(['reverb'])
        ->and(new SocketTestMessage(1, 1, 0))->toBeInstanceOf(ShouldBroadcastNow::class);
});

it('publishes numbered messages with n, count and sent_at_ms, in order, on the public channel', function (): void {
    $sent = fakeReverbBroadcaster();

    $this->artisan('quiz:socket-test', ['--count' => 3, '--interval' => 50])
        ->assertSuccessful();

    expect($sent)->toHaveCount(3);

    foreach ($sent as $index => $message) {
        // Laravel adds the sender's socket id as «socket» (null here); the three test keys are the contract.
        $payload = Arr::except($message['payload'], ['socket']);

        expect($message['channels'])->toBe(['quiz-socket-test'])
            ->and($message['event'])->toBe('socket.test')
            ->and(array_keys($payload))->toBe(['n', 'count', 'sent_at_ms'])
            ->and($payload['n'])->toBe($index + 1)
            ->and($payload['count'])->toBe(3)
            ->and($payload['sent_at_ms'])->toBeInt();
    }
});

it('waits the interval between messages and not after the last one', function (): void {
    fakeReverbBroadcaster();

    $this->artisan('quiz:socket-test', ['--count' => 4, '--interval' => 250])
        ->assertSuccessful();

    Sleep::assertSleptTimes(3);
    Sleep::assertSequence([
        Sleep::for(250)->milliseconds(),
        Sleep::for(250)->milliseconds(),
        Sleep::for(250)->milliseconds(),
    ]);
});

it('uses 100 messages every 200 ms by default', function (): void {
    $sent = fakeReverbBroadcaster();

    $this->artisan('quiz:socket-test')->assertSuccessful();

    expect($sent)->toHaveCount(100)
        ->and($sent[99]['payload']['count'])->toBe(100);
    Sleep::assertSleptTimes(99);
});

it('accepts the count and interval limits exactly', function (string $option, string $value): void {
    fakeReverbBroadcaster();

    $this->artisan('quiz:socket-test', [$option => $value])->assertSuccessful();
})->with([
    'count minimum' => ['--count', '1'],
    'interval minimum' => ['--interval', '50'],
]);

it('refuses a count or interval outside its range, or not a whole number, and sends nothing', function (string $option, string $value): void {
    $sent = fakeReverbBroadcaster();

    $this->artisan('quiz:socket-test', [$option => $value])
        ->expectsOutputToContain('--count must be a whole number from 1 to 1000')
        ->assertExitCode(1);

    expect($sent)->toHaveCount(0);
})->with([
    'count zero' => ['--count', '0'],
    'count above 1000' => ['--count', '1001'],
    'count not a number' => ['--count', 'many'],
    'count decimal' => ['--count', '2.5'],
    'interval below 50' => ['--interval', '49'],
    'interval above 5000' => ['--interval', '5001'],
    'interval not a number' => ['--interval', 'fast'],
]);

it('reports the missing keys and exits 1 without sending, naming the variables but not their values', function (string $setting): void {
    $sent = fakeReverbBroadcaster();
    config(['broadcasting.connections.reverb.'.$setting => null]);

    $this->artisan('quiz:socket-test', ['--count' => 1])
        ->expectsOutputToContain('REVERB_APP_ID, REVERB_APP_KEY and REVERB_APP_SECRET')
        ->assertExitCode(1);

    expect($sent)->toHaveCount(0);
})->with(['app_id', 'key', 'secret']);

it('reports that reverb cannot be reached, exits 1, and does not print the exception text', function (): void {
    fakeReverbBroadcaster(new RuntimeException('secret-looking detail test-app-secret'));

    $this->artisan('quiz:socket-test', ['--count' => 5])
        ->expectsOutputToContain('Reverb cannot be reached on 127.0.0.1:8081, so message 1 of 5 was not sent')
        ->doesntExpectOutputToContain('test-app-secret')
        ->assertExitCode(1);
});
