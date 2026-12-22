<?php

declare(strict_types=1);

namespace App\Integrations\Expo;

/**
 * Expo refused the request outright (HTTP 429), so nothing was sent and a retry is safe.
 */
final class ExpoRateLimitedException extends ExpoRequestException
{
    public function __construct(public readonly int $retryAfterSeconds)
    {
        parent::__construct('Expo is rate limiting requests.', 429);
    }
}
