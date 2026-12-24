<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use App\Domains\QuizRooms\Enums\QuizTargetKind;
use Spatie\LaravelData\Data;

/** The room or challenge a code or invite key names, by id. */
final class QuizTarget extends Data
{
    public function __construct(
        public QuizTargetKind $kind,
        public string $id,
    ) {}
}
