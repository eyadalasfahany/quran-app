<?php

declare(strict_types=1);

namespace App\Domains\Content\Models;

use Illuminate\Database\Eloquent\Model;

/** Read-only mirror row for the word meanings pack snapshot (ADR 0123). */
final class WordMeaning extends Model
{
    protected $table = 'word_meanings';

    public $incrementing = false;

    public $timestamps = false;
}
