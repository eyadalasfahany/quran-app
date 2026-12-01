<?php

declare(strict_types=1);

namespace App\Domains\Duas\Models;

use Illuminate\Database\Eloquent\Model;

/** Read-only mirror row for the Duas pack snapshot (ADR 0105). Composite keys are read through toBase(). */
final class DuaSourcedSegment extends Model
{
    protected $table = 'dua_sourced_segments';

    public $incrementing = false;

    public $timestamps = false;
}
