<?php

declare(strict_types=1);

namespace App\Domains\Usage\Services;

use Carbon\CarbonImmutable;

/**
 * Issues and checks the pass (ADR 0137): «v1.<expiry unix>.<base64url HMAC>». The key is derived from the pepper with the
 * label «usage-pass»; the HMAC covers the install id and the expiry. Nothing is stored on the server.
 */
final class UsagePassSigner
{
    private const string PASS_PATTERN = '/\Av1\.([0-9]{1,12})\.([A-Za-z0-9_-]{43})\z/';

    private const int MIN_DAYS = 25;

    private const int MAX_DAYS = 35;

    public function __construct(private readonly UsageSecret $secret) {}

    /**
     * A pass valid 25 to 35 days, the length spread at random so phones do not all renew together.
     */
    public function issue(string $installId, CarbonImmutable $now): string
    {
        $expiry = $now->getTimestamp() + random_int(self::MIN_DAYS, self::MAX_DAYS) * 86400;

        return 'v1.'.$expiry.'.'.$this->mac($installId, $expiry);
    }

    /**
     * False for a missing, malformed, expired, tampered or another phone's pass. Never an error.
     */
    public function isValid(string $installId, ?string $pass, CarbonImmutable $now): bool
    {
        if ($pass === null || preg_match(self::PASS_PATTERN, $pass, $matches) !== 1) {
            return false;
        }

        $expiry = (int) $matches[1];

        if ($expiry <= $now->getTimestamp()) {
            return false;
        }

        return hash_equals($this->mac($installId, $expiry), $matches[2]);
    }

    private function mac(string $installId, int $expiry): string
    {
        $key = hash_hmac('sha256', 'usage-pass', $this->secret->pepper(), true);

        return rtrim(strtr(base64_encode(hash_hmac('sha256', $installId."\x1f".$expiry, $key, true)), '+/', '-_'), '=');
    }
}
