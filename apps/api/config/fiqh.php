<?php

declare(strict_types=1);

return [

    /*
    |--------------------------------------------------------------------------
    | Development preview of the fiqh assistant (ADR 0106)
    |--------------------------------------------------------------------------
    |
    | Off by default. The routes are always registered, and EnsureFiqhAgentEnabled answers 404 unless this is
    | true, FIQH_AGENT_URL is set and the app is not in the production environment. Never set it on Railway.
    |
    */

    'enabled' => filter_var(env('FIQH_AGENT_ENABLED', false), FILTER_VALIDATE_BOOLEAN),

    /*
    |--------------------------------------------------------------------------
    | Python service (spikes/fiqh-rag/serve.py, internal, 127.0.0.1)
    |--------------------------------------------------------------------------
    |
    | The URL and the shared key are read here only. The key travels in the X-Fiqh-Key header and is never logged.
    |
    */

    'url' => env('FIQH_AGENT_URL', ''),
    'key' => env('FIQH_AGENT_KEY', ''),

    // Seconds per call to the service. The calls are short: a run is started, then polled.
    'timeout' => 5,

    'limits' => [
        // Questions per IP per minute (POST only; polling is not limited by this).
        'per_ip_minute' => 6,
    ],

];
