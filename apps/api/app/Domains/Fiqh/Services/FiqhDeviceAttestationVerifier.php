<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Services;

use App\Domains\Fiqh\Data\FiqhDeviceAttestationData;
use App\Domains\Fiqh\Exceptions\FiqhDeviceUntrustedException;

/**
 * Verifies device attestation and derives a stable opaque id for Python (ADR 0108). Never logs assertion, pepper, or
 * opaque id.
 *
 * Opaque id: lowercase hex SHA-256 of pepper, bundle id, platform and verified key joined by ASCII unit separator
 * (U+001F): pepper."\x1f".bundleId."\x1f".platform."\x1f".verifiedKey
 */
final class FiqhDeviceAttestationVerifier
{
    public function verify(FiqhDeviceAttestationData $attestation): string
    {
        $verifiedKey = $this->verifiedKeyFromAssertion($attestation->assertion);

        return $this->opaqueDeviceId($attestation->platform, $verifiedKey);
    }

    public function opaqueDeviceId(string $platform, string $verifiedKey): string
    {
        $pepper = (string) config('fiqh.attestation.pepper', '');

        if ($pepper === '') {
            throw new FiqhDeviceUntrustedException;
        }

        $bundleId = (string) config('fiqh.attestation.bundle_id', '');

        return hash('sha256', $pepper."\x1f".$bundleId."\x1f".$platform."\x1f".$verifiedKey);
    }

    private function verifiedKeyFromAssertion(string $assertion): string
    {
        if (preg_match('/^stub:v1:([A-Za-z0-9_-]+)$/', $assertion, $matches) === 1) {
            if (! config('fiqh.attestation.allow_stub', false)) {
                throw new FiqhDeviceUntrustedException;
            }

            return $matches[1];
        }

        throw new FiqhDeviceUntrustedException;
    }
}
