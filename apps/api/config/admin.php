<?php

declare(strict_types=1);

use App\Support\Env;

return [

    /*
    |--------------------------------------------------------------------------
    | Admin panel access
    |--------------------------------------------------------------------------
    |
    | Only these emails may open /admin (ADR 0103). Comma-separated in ADMIN_EMAILS; compared lower-case.
    | The account itself is created with `php artisan taybah:admin {email}`.
    |
    */

    'emails' => array_values(array_filter(array_map(
        static fn (string $email): string => mb_strtolower(trim($email)),
        explode(',', Env::string('ADMIN_EMAILS', '')),
    ), static fn (string $email): bool => $email !== '')),

    /*
    |--------------------------------------------------------------------------
    | Public base of the R2 bucket
    |--------------------------------------------------------------------------
    |
    | Announcement images are stored on the `r2` disk and served from this host (ADR 0061, ADR 0103).
    |
    */

    'r2_public_base' => 'https://audio.taybah-app.com',

];
