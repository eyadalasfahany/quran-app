<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Services;

/**
 * Checks whether the fiqh assistant is available on this deployment.
 */
final class FiqhAvailability
{
    /**
     * Returns true when the assistant is on (enabled flag AND service URL set).
     */
    public function enabled(): bool
    {
        $url = config('fiqh.url');

        return config('fiqh.enabled') === true && is_string($url) && $url !== '';
    }
}
