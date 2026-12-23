<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Repositories\Eloquent;

use App\Domains\Fiqh\Models\FiqhAttestKey;
use App\Domains\Fiqh\Repositories\Contracts\FiqhAttestKeyRepository;
use App\Support\Repositories\EloquentRepository;
use Illuminate\Database\UniqueConstraintViolationException;

/**
 * @extends EloquentRepository<FiqhAttestKey>
 */
final class EloquentFiqhAttestKeyRepository extends EloquentRepository implements FiqhAttestKeyRepository
{
    protected function model(): string
    {
        return FiqhAttestKey::class;
    }

    public function find(string $keyId): ?FiqhAttestKey
    {
        return $this->query()->where('key_id', $keyId)->first();
    }

    public function insert(string $keyId, string $publicKeyPem): bool
    {
        try {
            $this->query()->create([
                'key_id' => $keyId,
                'public_key' => $publicKeyPem,
                'counter' => 0,
            ]);
        } catch (UniqueConstraintViolationException) {
            return false;
        }

        return true;
    }

    public function advanceCounter(string $keyId, int $counter): bool
    {
        return $this->query()
            ->where('key_id', $keyId)
            ->where('counter', '<', $counter)
            ->update(['counter' => $counter]) === 1;
    }
}
