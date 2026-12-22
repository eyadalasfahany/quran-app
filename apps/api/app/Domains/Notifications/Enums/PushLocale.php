<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Enums;

/**
 * The language a phone reads in; the push text is sent in it (ADR 0134). No shared locale enum existed.
 */
enum PushLocale: string
{
    case Arabic = 'ar';
    case English = 'en';
}
