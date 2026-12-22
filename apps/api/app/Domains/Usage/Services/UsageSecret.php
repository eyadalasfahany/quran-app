<?php

declare(strict_types=1);

namespace App\Domains\Usage\Services;

use App\Domains\Usage\Exceptions\UsageUnavailableException;

/**
 * The server's pepper for usage keys and passes (ADR 0137). Read from the same setting as the fiqh device ids; a missing
 * pepper refuses the report before anything is counted.
 */
final class UsageSecret
{
    public function pepper(): string
    {
        $pepper = (string) config('fiqh.attestation.pepper', '');

        if ($pepper === '') {
            throw new UsageUnavailableException;
        }

        return $pepper;
    }
}
