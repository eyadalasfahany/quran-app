<?php

declare(strict_types=1);

namespace App\Domains\Usage\Data;

use Spatie\LaravelData\Data;

/**
 * A total and how many reports it comes from. Under ten reports a figure is not shown (ADR 0137).
 */
final class UsageFigureData extends Data
{
    public function __construct(
        public readonly int $value,
        public readonly int $reports,
    ) {}

    public function isFewerThanTen(): bool
    {
        return $this->reports >= 1 && $this->reports <= 9;
    }
}
