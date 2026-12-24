<?php

declare(strict_types=1);

use App\Domains\QuizRooms\Support\IdleSocketSweep;
use Illuminate\Support\Facades\Log;
use Laravel\Reverb\Application;
use Laravel\Reverb\Contracts\ApplicationProvider;
use Laravel\Reverb\Contracts\Connection as ConnectionContract;
use Laravel\Reverb\Contracts\WebSocketConnection;
use Laravel\Reverb\Protocols\Pusher\ConnectionRegistry;
use Ratchet\RFC6455\Messaging\Frame;

/*
| The reverb sweep (plan R1b) with the vendor classes: real connection objects in Reverb's registry, a mocked WebSocket
| underneath. Nothing reaches the network.
*/

/**
 * One fixture application in Reverb's config, so the registry has an application to read. Values are placeholders.
 */
function sweepApplication(): Application
{
    config(['reverb.apps.apps' => [[
        'app_id' => 'fixture-app',
        'key' => 'FIXTURE-key',
        'secret' => 'FIXTURE-secret',
        'ping_interval' => 60,
        'activity_timeout' => 30,
        'allowed_origins' => ['*'],
        'max_message_size' => 10000,
        'max_connections' => 1000,
        'options' => ['host' => '127.0.0.1', 'port' => 8081, 'scheme' => 'http', 'useTLS' => false],
    ]]]);

    return app(ApplicationProvider::class)->findById('fixture-app');
}

/**
 * A Reverb connection with a fixed id, whose termination is recorded instead of closing a socket.
 *
 * @param  list<string>  $channels
 */
function sweepConnection(Application $application, string $id, array $channels, stdClass $log): ConnectionContract
{
    $websocket = Mockery::mock(WebSocketConnection::class);
    $websocket->shouldIgnoreMissing();

    $connection = new class($websocket, $application, null, $id, $log) extends ConnectionContract
    {
        public function __construct(WebSocketConnection $websocket, Application $application, ?string $origin, private readonly string $socketId, private readonly object $log)
        {
            parent::__construct($websocket, $application, $origin);
        }

        public function identifier(): string
        {
            return $this->socketId;
        }

        public function id(): string
        {
            return $this->socketId;
        }

        public function send(string $message): void {}

        public function control(string $type = Frame::OP_PING): void {}

        public function terminate(): void
        {
            $this->log->closed[] = $this->socketId;
        }
    };

    foreach ($channels as $channel) {
        $connection->addChannel($channel);
    }

    app(ConnectionRegistry::class)->add($connection);

    return $connection;
}

it('closes only the idle sockets that hold no room, and keeps a room member however old', function (): void {
    $application = sweepApplication();
    $log = new stdClass;
    $log->closed = [];

    sweepConnection($application, 'sweep-idle.1', [], $log);
    sweepConnection($application, 'sweep-member.1', ['presence-quiz-room.01jfxwtestroom0000000000001.1'], $log);
    sweepConnection($application, 'sweep-test.1', ['quiz-socket-test'], $log);

    $sweep = new IdleSocketSweep;

    $sweep->sweep(1000.0);
    expect($log->closed)->toBe([]);

    $sweep->sweep(1031.0);
    expect($log->closed)->toBe(['sweep-idle.1']);

    $sweep->sweep(1400.0);
    expect($log->closed)->toBe(['sweep-idle.1', 'sweep-test.1']);
});

it('the sweep never throws into the loop: a failure is logged by class name and returns zero', function (): void {
    sweepApplication();
    Log::spy();
    app()->instance(ConnectionRegistry::class, new class extends ConnectionRegistry
    {
        public function for(Application $application): array
        {
            throw new RuntimeException('FIXTURE registry is down');
        }
    });

    expect((new IdleSocketSweep)->sweep(1000.0))->toBe(0);

    Log::shouldHaveReceived('warning')
        ->with('Quiz socket: the idle sweep failed.', ['error' => RuntimeException::class]);
});
