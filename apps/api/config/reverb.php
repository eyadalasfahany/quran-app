<?php

declare(strict_types=1);

/*
| Reverb, the WebSocket server for the quiz rooms (ADR 0152). It runs as the reverb program in the API container
| (docker/supervisord.conf) on 127.0.0.1:8081. FrankenPHP's Caddy passes /app/* to it (docker/quiz-socket.caddy);
| the publishing path /apps/* is never exposed.
*/

return [

    /*
    |--------------------------------------------------------------------------
    | Default Reverb Server
    |--------------------------------------------------------------------------
    |
    | This option controls the default server used by Reverb to handle
    | incoming messages as well as broadcasting message to all your
    | connected clients. At this time only "reverb" is supported.
    |
    */

    'default' => env('REVERB_SERVER', 'reverb'),

    /*
    |--------------------------------------------------------------------------
    | Reverb Servers
    |--------------------------------------------------------------------------
    |
    | Here you may define details for each of the supported Reverb servers.
    | Each server has its own configuration options that are defined in
    | the array below. You should ensure all the options are present.
    |
    */

    'servers' => [

        'reverb' => [
            'host' => env('REVERB_SERVER_HOST', '127.0.0.1'),
            'port' => env('REVERB_SERVER_PORT', 8081),
            'path' => env('REVERB_SERVER_PATH', ''),
            'hostname' => env('REVERB_HOST'),
            'options' => [
                'tls' => [],
            ],
            'max_request_size' => 64_000,
            // One container, one server: no Redis fan-out between servers (ADR 0152).
            'scaling' => [
                'enabled' => false,
                'channel' => env('REVERB_SCALING_CHANNEL', 'reverb'),
                'server' => [
                    'url' => env('REDIS_URL'),
                    'host' => env('REDIS_HOST', '127.0.0.1'),
                    'port' => env('REDIS_PORT', '6379'),
                    'username' => env('REDIS_USERNAME'),
                    'password' => env('REDIS_PASSWORD'),
                    'database' => env('REDIS_DB', '0'),
                    'timeout' => env('REDIS_TIMEOUT', 60),
                ],
            ],
            'pulse_ingest_interval' => env('REVERB_PULSE_INGEST_INTERVAL', 15),
            'telescope_ingest_interval' => env('REVERB_TELESCOPE_INGEST_INTERVAL', 15),
        ],

    ],

    /*
    |--------------------------------------------------------------------------
    | Reverb Applications
    |--------------------------------------------------------------------------
    |
    | Here you may define how Reverb applications are managed. If you choose
    | to use the "config" provider, you may define an array of apps which
    | your server will support, including their connection credentials.
    |
    */

    'apps' => [

        'provider' => 'config',

        'apps' => [
            [
                'key' => env('REVERB_APP_KEY'),
                'secret' => env('REVERB_APP_SECRET'),
                'app_id' => env('REVERB_APP_ID'),
                'options' => [
                    'host' => env('REVERB_HOST'),
                    'port' => env('REVERB_PORT', 443),
                    'scheme' => env('REVERB_SCHEME', 'https'),
                    'useTLS' => env('REVERB_SCHEME', 'https') === 'https',
                ],
                // Not a guard: React Native on Android can send an Origin header. The socket carries no cookies,
                // and a room channel needs a signature (ADR 0152), so the origin does not decide who may connect.
                'allowed_origins' => ['*'],
                'ping_interval' => 30,
                // A dead phone link is noticed within about 20 seconds.
                'activity_timeout' => 15,
                // Stays below the default event loop's 1,024 open files; over the limit the server refuses (ADR 0152).
                'max_connections' => (int) env('REVERB_APP_MAX_CONNECTIONS', 900),
                // Phones only send subscribe, ping and pong frames.
                'max_message_size' => 4_096,
                'max_channels_per_connection' => 5,
                // Phones never send client events: the API is the only sender (ADR 0152).
                'accept_client_events_from' => 'none',
                // Per connection: a phone sends about 5 frames a minute.
                'rate_limiting' => [
                    'enabled' => true,
                    'max_attempts' => 100,
                    'decay_seconds' => 60,
                    'terminate_on_limit' => true,
                ],
            ],
        ],

    ],

];
