<?php

declare(strict_types=1);

namespace App\Filament\Widgets;

use App\Domains\Usage\Data\UsageBadgeEarnedData;
use App\Domains\Usage\Data\UsageFigureData;
use App\Domains\Usage\Enums\UsageBadgeTier;
use App\Domains\Usage\Services\UsageTotalsService;
use App\Filament\Widgets\Concerns\FormatsUsageFigures;
use Carbon\CarbonImmutable;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Filament\Widgets\TableWidget;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * Badges somebody earned over the last 30 full days, most earned first, with how many readers earned each (ADR 0137).
 * Numbers only: a badge is never linked to a reader.
 */
final class BadgesEarnedWidget extends TableWidget
{
    use FormatsUsageFigures;

    protected static bool $isLazy = false;

    protected int|string|array $columnSpan = 'full';

    public function table(Table $table): Table
    {
        return $table
            ->heading('Badges earned, last 30 days')
            ->records(function (int|string $page, int|string $recordsPerPage): LengthAwarePaginator {
                $usage = app(UsageTotalsService::class);
                $day = $usage->lastFullDay(CarbonImmutable::now('UTC'));
                $badges = $usage->earnedBadges($day->subDays(29), $day);
                $perPage = (int) $recordsPerPage;
                $currentPage = (int) $page;

                $rows = array_map(static fn (UsageBadgeEarnedData $badge): array => [
                    'key' => $badge->id,
                    'ar' => $badge->ar,
                    'en' => $badge->en,
                    'tier' => $badge->tier,
                    'readers' => $badge->readers,
                ], $badges);

                return new LengthAwarePaginator(
                    array_slice($rows, ($currentPage - 1) * $perPage, $perPage),
                    count($rows),
                    $perPage,
                    $currentPage,
                );
            })
            ->columns([
                TextColumn::make('ar')->label('Arabic name'),
                TextColumn::make('en')->label('English name'),
                TextColumn::make('tier')
                    ->label('Tier')
                    ->formatStateUsing(fn (UsageBadgeTier $state): string => ucfirst($state->value)),
                TextColumn::make('readers')
                    ->label('Readers')
                    ->formatStateUsing(fn (UsageFigureData $state): string => $this->figureText($state)),
            ])
            ->paginated([10, 25, 50]);
    }
}
