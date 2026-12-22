<?php

declare(strict_types=1);

namespace App\Filament\Widgets\Concerns;

use App\Domains\Usage\Data\UsageFigureData;

/**
 * Figures as text (ADR 0137): a figure from one to nine reports reads «Fewer than 10»; zero reads 0.
 */
trait FormatsUsageFigures
{
    protected function figureText(UsageFigureData $figure): string
    {
        return $figure->isFewerThanTen() ? 'Fewer than 10' : number_format($figure->value);
    }

    /**
     * The proven part of a total, as a share. A total under ten reports is not shown.
     */
    protected function shareText(UsageFigureData $total, UsageFigureData $proven): string
    {
        if ($total->isFewerThanTen()) {
            return 'Fewer than 10';
        }

        if ($total->value === 0) {
            return '0%';
        }

        return (int) round(100 * $proven->value / $total->value).'%';
    }
}
