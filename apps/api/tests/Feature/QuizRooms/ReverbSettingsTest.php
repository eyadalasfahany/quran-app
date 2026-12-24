<?php

declare(strict_types=1);

use Illuminate\Broadcasting\BroadcastManager;
use Illuminate\Support\Facades\Config;

/*
| Quiz rooms socket limits (ADR 0152, step R1, best-practice values). Read from the config, and the timeout is read
| from the real Guzzle client that the pusher factory builds. No socket is opened.
*/

function reverbApp(): array
{
    return config('reverb.apps.apps.0');
}

it('caps open connections at 900 by default, below the 1,024 files of the default event loop', function (): void {
    expect(reverbApp()['max_connections'])->toBe(900);
});

it('caps each connection at 5 channels and a 4,096-byte message, since phones send only subscribe, ping and pong', function (): void {
    expect(reverbApp()['max_channels_per_connection'])->toBe(5)
        ->and(reverbApp()['max_message_size'])->toBe(4_096);
});

it('closes a dead link after 15 seconds of silence and pings every 30 seconds', function (): void {
    expect(reverbApp()['activity_timeout'])->toBe(15)
        ->and(reverbApp()['ping_interval'])->toBe(30);
});

it('rate-limits each connection to 100 frames a minute and ends it when the limit is hit', function (): void {
    expect(reverbApp()['rate_limiting'])->toBe([
        'enabled' => true,
        'max_attempts' => 100,
        'decay_seconds' => 60,
        'terminate_on_limit' => true,
    ]);
});

it('allows no client events: the API is the only sender', function (): void {
    expect(reverbApp()['accept_client_events_from'])->toBe('none');
});

it('takes a 64,000-byte request at most, and binds to 127.0.0.1:8081 with scaling off', function (): void {
    expect(config('reverb.servers.reverb.max_request_size'))->toBe(64_000)
        ->and(config('reverb.servers.reverb.host'))->toBe('127.0.0.1')
        ->and((int) config('reverb.servers.reverb.port'))->toBe(8081)
        ->and(config('reverb.servers.reverb.scaling.enabled'))->toBeFalse();
});

it('a stuck socket server fails the publish within 2 seconds, never holding a web request (connect 1 s, total 2 s)', function (): void {
    config([
        'broadcasting.connections.reverb.app_id' => 'test-app-id',
        'broadcasting.connections.reverb.key' => 'test-app-key',
        'broadcasting.connections.reverb.secret' => 'test-app-secret',
    ]);

    $pusher = app(BroadcastManager::class)->pusher(config('broadcasting.connections.reverb'));

    $client = (new ReflectionProperty($pusher, 'client'))->getValue($pusher);

    expect($client->getConfig('connect_timeout'))->toBe(1)
        ->and($client->getConfig('timeout'))->toBe(2);
});
