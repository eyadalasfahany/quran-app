<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use Spatie\LaravelData\Data;

/**
 * An iOS App Attest key to register: its key id, the attestation object and the challenge it was made over (ADR 0133).
 */
final class RegisterFiqhAttestKeyData extends Data
{
    public function __construct(
        public readonly string $keyId,
        public readonly string $attestation,
        public readonly string $challenge,
    ) {}
}
