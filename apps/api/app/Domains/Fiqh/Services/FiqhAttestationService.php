<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Services;

use App\Domains\Fiqh\Data\RegisterFiqhAttestKeyData;
use App\Domains\Fiqh\Exceptions\FiqhDeviceUntrustedException;
use App\Domains\Fiqh\Repositories\Contracts\FiqhAttestKeyRepository;
use Illuminate\Support\Facades\Cache;

/**
 * Issues the one-time challenge and registers an iOS App Attest key over it (ADR 0133). The challenge is single use and
 * lives five minutes; any failed check is the same untrusted refusal.
 */
final class FiqhAttestationService
{
    public const int CHALLENGE_SECONDS = 300;

    public function __construct(
        private readonly AppAttestVerifier $appAttest,
        private readonly FiqhAttestKeyRepository $keys,
    ) {}

    /**
     * 32 random bytes, base64url, stored under the SHA-256 of the challenge.
     */
    public function issueChallenge(): string
    {
        $challenge = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');

        Cache::put(self::challengeKey($challenge), true, self::CHALLENGE_SECONDS);

        return $challenge;
    }

    /**
     * Spends a challenge: true only when it was live, and it is gone afterwards either way (ADR 0137 reuses this).
     */
    public function consumeChallenge(string $challenge): bool
    {
        return Cache::pull(self::challengeKey($challenge)) !== null;
    }

    public function registerKey(RegisterFiqhAttestKeyData $data): void
    {
        // Pulled before any other check: a challenge is spent even when the attestation is refused.
        if (! $this->consumeChallenge($data->challenge)) {
            throw new FiqhDeviceUntrustedException;
        }

        $publicKey = $this->appAttest->attestedPublicKey($data->keyId, $data->attestation, $data->challenge);

        if (! $this->keys->insert($data->keyId, $publicKey)) {
            throw new FiqhDeviceUntrustedException;
        }
    }

    private static function challengeKey(string $challenge): string
    {
        return 'fiqh:attest:challenge:'.hash('sha256', $challenge);
    }
}
