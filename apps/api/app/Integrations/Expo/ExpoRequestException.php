<?php

declare(strict_types=1);

namespace App\Integrations\Expo;

use RuntimeException;

/**
 * Carries a fixed message and the HTTP status only. Expo's own text can echo a push token, so it is never kept.
 */
class ExpoRequestException extends RuntimeException
{
    public function __construct(string $message, public readonly int $status = 0)
    {
        parent::__construct($message);
    }
}
