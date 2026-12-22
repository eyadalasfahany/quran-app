<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;

/**
 * An App Attest key of one iOS install (ADR 0133). The counter only grows; it is updated atomically by the repository.
 *
 * @property int $id
 * @property string $key_id
 * @property string $public_key
 * @property int $counter
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 */
final class FiqhAttestKey extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'key_id',
        'public_key',
        'counter',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'counter' => 'integer',
            'created_at' => 'immutable_datetime',
            'updated_at' => 'immutable_datetime',
        ];
    }
}
