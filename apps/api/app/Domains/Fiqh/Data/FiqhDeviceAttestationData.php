<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use Spatie\LaravelData\Data;

/**
 * Device attestation from the app. Laravel verifies the assertion and never forwards it to Python (ADR 0108).
 */
final class FiqhDeviceAttestationData extends Data
{
    public function __construct(
        public readonly string $platform,
        public readonly string $assertion,
    ) {}
}
