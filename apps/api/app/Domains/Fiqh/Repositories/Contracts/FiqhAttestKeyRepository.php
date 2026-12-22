<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Repositories\Contracts;

use App\Domains\Fiqh\Models\FiqhAttestKey;

interface FiqhAttestKeyRepository
{
    public function find(string $keyId): ?FiqhAttestKey;

    /**
     * Stores a new key with counter 0. Returns false when the key id already exists; a stored key is never overwritten.
     */
    public function insert(string $keyId, string $publicKeyPem): bool;

    /**
     * Moves the counter to $counter only if it is lower, in one statement. True when exactly one row changed.
     */
    public function advanceCounter(string $keyId, int $counter): bool;
}
