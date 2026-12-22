<?php

declare(strict_types=1);

namespace App\Domains\Usage\Data;

use Spatie\LaravelData\Data;

final class UsageDayFigureData extends Data
{
    public function __construct(
        public readonly string $date,
        public readonly UsageFigureData $figure,
    ) {}
}
