<?php

declare(strict_types=1);

return [

    /*
    |--------------------------------------------------------------------------
    | Push subscriptions («أخبار طيبة», ADR 0134)
    |--------------------------------------------------------------------------
    |
    | stale_after_days: a phone not seen for this long is pruned by the daily model:prune in routes/console.php.
    | per_ip_minute: the per-address limit on PUT and DELETE /api/v1/push-subscription.
    |
    */

    'push_subscriptions' => [
        'stale_after_days' => 180,
        'per_ip_minute' => 20,
    ],

];
