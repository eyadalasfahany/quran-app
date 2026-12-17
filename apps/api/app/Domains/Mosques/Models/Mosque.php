<?php

declare(strict_types=1);

namespace App\Domains\Mosques\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * One OpenStreetMap mosque we host (ADR 0122). Loaded by mosques:import, never by a request.
 *
 * @property string $id
 * @property string|null $name_ar
 * @property string|null $name
 * @property float $lat
 * @property float $lng
 */
final class Mosque extends Model
{
    protected $table = 'mosques';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    /** @var list<string> */
    protected $fillable = ['id', 'name_ar', 'name', 'lat', 'lng'];

    /** @var array<string, string> */
    protected $casts = [
        'lat' => 'float',
        'lng' => 'float',
    ];
}
