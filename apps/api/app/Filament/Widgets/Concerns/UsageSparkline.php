<?php

declare(strict_types=1);

namespace App\Filament\Widgets\Concerns;

use Illuminate\Contracts\Support\Arrayable;

/**
 * A 30-day sparkline for a stat card (ADR 0137). Filament draws it with Chart.js, where a null point is a gap: a day under
 * ten reports is never drawn with its real value.
 *
 * @implements Arrayable<int, int|null>
 */
final readonly class UsageSparkline implements Arrayable
{
    /**
     * @param  list<int|null>  $points
     */
    public function __construct(private array $points) {}

    /**
     * @return list<int|null>
     */
    public function toArray(): array
    {
        return $this->points;
    }
}
