<?php

declare(strict_types=1);

namespace App\Filament\Resources\Notifications\Tables;

use App\Domains\Notifications\Enums\BroadcastStatus;
use App\Domains\Notifications\Models\Broadcast;
use Filament\Actions\EditAction;
use Filament\Support\Enums\FontWeight;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;

final class BroadcastsTable
{
    public static function configure(Table $table): Table
    {
        return $table
            ->defaultSort('id', 'desc')
            ->columns([
                TextColumn::make('title_en')
                    ->label('Title')
                    ->weight(FontWeight::SemiBold),
                TextColumn::make('status')
                    ->badge()
                    ->formatStateUsing(static fn (BroadcastStatus $state): string => match ($state) {
                        BroadcastStatus::Draft => 'Draft',
                        BroadcastStatus::Sending => 'Sending',
                        BroadcastStatus::Sent => 'Sent',
                    })
                    ->color(static fn (BroadcastStatus $state): string => match ($state) {
                        BroadcastStatus::Draft => 'info',
                        BroadcastStatus::Sending => 'warning',
                        BroadcastStatus::Sent => 'success',
                    }),
                TextColumn::make('sent_at')
                    ->label('Sent')
                    ->dateTime('j M Y, H:i')
                    ->placeholder('—'),
                TextColumn::make('accepted')
                    ->state(static fn (Broadcast $record): ?int => $record->status === BroadcastStatus::Draft ? null : $record->accepted)
                    ->placeholder('—'),
                TextColumn::make('failed')
                    ->state(static fn (Broadcast $record): ?int => $record->status === BroadcastStatus::Draft ? null : $record->failed)
                    ->placeholder('—'),
                TextColumn::make('removed')
                    ->state(static fn (Broadcast $record): ?int => $record->status === BroadcastStatus::Draft ? null : $record->removed)
                    ->placeholder('—'),
            ])
            ->recordActions([
                EditAction::make()->icon(null)->label('Open'),
            ]);
    }
}
