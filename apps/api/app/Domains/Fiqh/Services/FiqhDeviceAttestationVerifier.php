<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Services;

use App\Domains\Fiqh\Data\FiqhDeviceAttestationData;
use App\Domains\Fiqh\Exceptions\FiqhDeviceUntrustedException;
use App\Domains\Fiqh\Repositories\Contracts\FiqhAttestKeyRepository;

/**
 * Verifies device attestation and derives a stable opaque id for Python (ADR 0108, ADR 0133). Never logs assertion,
 * pepper, key id, install id or opaque id.
 *
 * The assertion's prefix picks the check: a stub (only when allowed), an App Attest assertion (iOS) or a Play Integrity
 * token (Android). The verified key is 'appattest:'.keyId or 'playintegrity:'.installId for a real proof, so a stub can
 * never take a real device's id.
 *
 * Opaque id: lowercase hex SHA-256 of pepper, bundle id, platform and verified key joined by ASCII unit separator
 * (U+001F): pepper."\x1f".bundleId."\x1f".platform."\x1f".verifiedKey
 */
final class FiqhDeviceAttestationVerifier
{
    public function __construct(
        private readonly AppAttestVerifier $appAttest,
        private readonly PlayIntegrityVerifier $playIntegrity,
        private readonly FiqhAttestKeyRepository $keys,
    ) {}

    public function verify(FiqhDeviceAttestationData $attestation, string $question): string
    {
        $verifiedKey = match (true) {
            str_starts_with($attestation->assertion, 'stub:') => $this->stubKey($attestation->assertion),
            str_starts_with($attestation->assertion, 'appattest:') => $this->appAttestKey($attestation->platform, $attestation->assertion, $question),
            str_starts_with($attestation->assertion, 'playintegrity:') => $this->playIntegrityKey($attestation->platform, $attestation->assertion, $question),
            default => throw new FiqhDeviceUntrustedException,
        };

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

    private function stubKey(string $assertion): string
    {
        if (preg_match('/^stub:v1:([A-Za-z0-9_-]+)$/', $assertion, $matches) !== 1) {
            throw new FiqhDeviceUntrustedException;
        }

        if (! config('fiqh.attestation.allow_stub', false)) {
            throw new FiqhDeviceUntrustedException;
        }

        return $matches[1];
    }

    /**
     * «appattest:v1:<key id>:<assertion>», iOS only. The counter is stored only after the signature and the app id check.
     */
    private function appAttestKey(string $platform, string $assertion, string $question): string
    {
        if ($platform !== 'ios' || preg_match('/^appattest:v1:([A-Za-z0-9+\/]{43}=):([A-Za-z0-9+\/=]+)\z/', $assertion, $matches) !== 1) {
            throw new FiqhDeviceUntrustedException;
        }

        [, $keyId, $signedAssertion] = $matches;
        $key = $this->keys->find($keyId) ?? throw new FiqhDeviceUntrustedException;

        $counter = $this->appAttest->assertionCounter($keyId, $key->public_key, $key->counter, $signedAssertion, $question);

        if (! $this->keys->advanceCounter($keyId, $counter)) {
            throw new FiqhDeviceUntrustedException;
        }

        return 'appattest:'.$keyId;
    }

    /**
     * «playintegrity:v1:<install id>:<token>», Android only.
     */
    private function playIntegrityKey(string $platform, string $assertion, string $question): string
    {
        if ($platform !== 'android' || preg_match('/^playintegrity:v1:([A-Za-z0-9_-]{16,64}):(\S+)\z/', $assertion, $matches) !== 1) {
            throw new FiqhDeviceUntrustedException;
        }

        [, $installId, $token] = $matches;
        $this->playIntegrity->verify($token, $installId, $question);

        return 'playintegrity:'.$installId;
    }
}
