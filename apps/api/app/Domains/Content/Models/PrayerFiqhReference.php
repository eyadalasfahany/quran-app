<?php

declare(strict_types=1);

namespace App\Domains\Content\Models;

use Illuminate\Database\Eloquent\Model;

/** Read-only mirror row for the prayer fiqh pack snapshot (ADR 0111). */
final class PrayerFiqhReference extends Model
{
    protected $table = 'prayer_fiqh_references';

    public $incrementing = false;

    public $timestamps = false;
}
