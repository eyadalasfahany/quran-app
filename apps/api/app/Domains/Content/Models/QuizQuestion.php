<?php

declare(strict_types=1);

namespace App\Domains\Content\Models;

use Illuminate\Database\Eloquent\Model;

/** Read-only mirror row for the quiz pack snapshot (ADR 0140). */
final class QuizQuestion extends Model
{
    protected $table = 'quiz_questions';

    public $incrementing = false;

    public $timestamps = false;
}
