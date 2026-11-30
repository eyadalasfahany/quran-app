<?php

declare(strict_types=1);

namespace App\Filament\Resources\Announcements\Tables;

use App\Domains\Announcements\Models\Announcement;
use Filament\Actions\EditAction;
use Filament\Support\Enums\FontWeight;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;

/**
 * The «What's new» list (ADR 0103): title, status, start and end, newest first.
 */
final class AnnouncementsTable
{
    public static function configure(Table $table): Table
    {
        return $table
            ->defaultSort('id', 'desc')
            ->paginated(false)
            ->columns([
                TextColumn::make('title_en')
                    ->label('Title')
                    ->weight(FontWeight::SemiBold),
                TextColumn::make('status')
                    ->state(static fn (Announcement $record): string => self::status($record))
                    ->badge()
                    ->color(static fn (string $state): string => match ($state) {
                        'Live' => 'success',
                        'Scheduled' => 'warning',
                        'Draft' => 'info',
                        default => 'gray',
                    }),
                TextColumn::make('starts_at')
                    ->label('Starts')
                    ->dateTime('j M Y, H:i')
                    ->placeholder('—'),
                TextColumn::make('ends_at')
                    ->label('Ends')
                    ->dateTime('j M Y, H:i')
                    ->placeholder('—'),
            ])
            ->recordActions([
                EditAction::make()->icon(null),
            ]);
    }

    /**
     * Draft, Scheduled, Live or Ended, by the same rule as the public endpoint.
     */
    private static function status(Announcement $record): string
    {
        $now = now();

        return match (true) {
            ! $record->is_published => 'Draft',
            $record->ends_at !== null && $record->ends_at->lessThanOrEqualTo($now) => 'Ended',
            $record->starts_at !== null && $record->starts_at->greaterThan($now) => 'Scheduled',
            default => 'Live',
        };
    }
}
