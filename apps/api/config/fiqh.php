<?php

declare(strict_types=1);

return [

    /*
    |--------------------------------------------------------------------------
    | Fiqh assistant (ADR 0107)
    |--------------------------------------------------------------------------
    |
    | Off by default. Routes are always registered. EnsureFiqhAgentEnabled answers 404 unless this is true and
    | FIQH_AGENT_URL is a non-empty string. Production environment is allowed. Never log the key.
    |
    */

    'enabled' => filter_var(env('FIQH_AGENT_ENABLED', false), FILTER_VALIDATE_BOOLEAN),

    /*
    |--------------------------------------------------------------------------
    | Python service (Railway private fiqh-agent, or local spikes/fiqh-rag/serve.py)
    |--------------------------------------------------------------------------
    |
    | The URL and the shared key are read here only. The key travels in the X-Fiqh-Key header and is never logged.
    | Default URL is empty.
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

    /*
    |--------------------------------------------------------------------------
    | Device attestation (ADR 0108)
    |--------------------------------------------------------------------------
    |
    | Pepper is a long random secret in .env only. Stub attestation is for local dev and simulators.
    |
    */

    'attestation' => [
        'allow_stub' => filter_var(env('FIQH_ATTESTATION_ALLOW_STUB', false), FILTER_VALIDATE_BOOLEAN),
        'pepper' => env('FIQH_DEVICE_ID_PEPPER', ''),
        'bundle_id' => env('FIQH_BUNDLE_ID', 'com.taybahapp.taybah'),
    ],

];
