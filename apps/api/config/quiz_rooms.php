<?php

declare(strict_types=1);

/*
|--------------------------------------------------------------------------
| Quiz rooms «العب مع الآخرين» (ADR 0152, docs/plans/quiz-rooms.md, docs/plans/quiz-rooms-contract.md)
|--------------------------------------------------------------------------
|
| Every time and limit the rooms use is here, never in code. Times are milliseconds unless the name says seconds.
*/

return [

    // Open rooms at once; the server refuses a new room past this (quiz_rooms_busy, 503).
    'max_open_rooms' => (int) env('QUIZ_ROOMS_MAX_OPEN', 80),

    // «تحدَّ صديقك» (contract §6): challenges have their own cap, kept apart from the rooms above.
    'challenges' => [
        // Open challenges at once; the server refuses a new one past this (quiz_rooms_busy, 503).
        'max_open' => (int) env('QUIZ_CHALLENGES_MAX_OPEN', 5000),
        // A challenge is kept this long from its creation; its document never outlives it (plan §2: 7 days).
        'ttl_ms' => 604800000,
        'question_count' => 10,
        'seconds' => 10,
        'player_limit' => 10,
    ],

    // The Redis connection the rooms live in. Tests point it at a dedicated database.
    'redis_connection' => env('QUIZ_ROOMS_REDIS_CONNECTION', 'default'),

    // Every room key expires this long after its last write (the clock writes every poll, so a live room keeps it).
    'room_ttl_ms' => 86400000,

    // Codes tried again when taken, and the compare-and-set retries a change makes before it gives up (503).
    'code_attempts' => 20,

    'conflict' => [
        'attempts' => 30,
        'sleep_min_us' => 1000,
        'sleep_max_us' => 10000,
    ],

    // The public list: at most this many rooms, read from this many newest entries.
    'public_list_limit' => 30,
    'public_list_scan' => 200,

    'timings' => [
        'start_lead_ms' => 3500,
        // An answer counts from this long before the start; answer_ms is 0 when it comes early.
        'answer_early_ms' => 300,
        'restart_lead_ms' => 2000,
        'grace_ms' => 500,
        'restart_after_ms' => 3000,
        'reveal_ms' => 4000,
        'next_lead_ms' => 700,
        // Longer than a poll, so a member goes offline only after two polls without them (10 to 20 seconds).
        'presence_window_ms' => 12000,
        'presence_poll_ms' => 10000,
        'host_offline_ms' => 20000,
        'alone_idle_ms' => 600000,
        'host_idle_ms' => 300000,
        'last_seen_write_ms' => 5000,
        'name_max_length' => 20,
    ],

    // The clock (quiz:run-rooms): a pass every tick, at most `batch` rooms, a failed room retried after `retry_ms`.
    'clock' => [
        'tick_us' => 50000,
        'batch' => 50,
        'retry_ms' => 1000,
        'memory_limit_mb' => 128,
    ],

    'limits' => [
        // Creating a room: per address, decays in `create_decay_minutes`.
        'create_per_address' => 20,
        'create_decay_minutes' => 10,
        // Creating a challenge: per address, decays in the same minutes.
        'challenge_create_per_address' => 20,
        // Preview and join: per address, per minute.
        'lookup_per_minute' => 60,
        // The public list: per address, per minute.
        'list_per_minute' => 240,
        // Member requests: per member token (or per address without one), per minute.
        'member_per_minute' => 240,
        // Wrong codes: `per_address` from one address, `everyone` from all, in `window_seconds`.
        'wrong_codes' => [
            'per_address' => 10,
            'everyone' => 1000,
            'window_seconds' => 600,
        ],
    ],

];
