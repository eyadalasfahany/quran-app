<?php

declare(strict_types=1);

namespace App\Filament\Resources\Notifications\Schemas;

use App\Domains\Announcements\Enums\AnnouncementDestination;
use App\Domains\Announcements\Rules\ValidVerseKey;
use App\Domains\Notifications\Enums\BroadcastStatus;
use App\Domains\Notifications\Models\Broadcast;
use Closure;
use Filament\Forms\Components\Placeholder;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Illuminate\Contracts\View\View;

final class BroadcastForm
{
    public static function configure(Schema $schema): Schema
    {
        return $schema
            ->columns(3)
            ->components([
                Grid::make(1)
                    ->columnSpan(2)
                    ->schema([
                        Section::make('Message')
                            ->schema([
                                TextInput::make('title_ar')
                                    ->label('Title (Arabic)')
                                    ->helperText('Up to 80 characters.')
                                    ->required()
                                    ->maxLength(80)
                                    ->extraInputAttributes(['dir' => 'rtl'])
                                    ->live(debounce: 300)
                                    ->disabled(self::sent()),
                                Textarea::make('body_ar')
                                    ->label('Text (Arabic)')
                                    ->helperText('Up to 240 characters.')
                                    ->required()
                                    ->maxLength(240)
                                    ->rows(3)
                                    ->extraInputAttributes(['dir' => 'rtl'])
                                    ->live(debounce: 300)
                                    ->disabled(self::sent()),
                                TextInput::make('title_en')
                                    ->label('Title (English)')
                                    ->helperText('Up to 80 characters.')
                                    ->required()
                                    ->maxLength(80)
                                    ->live(debounce: 300)
                                    ->disabled(self::sent()),
                                Textarea::make('body_en')
                                    ->label('Text (English)')
                                    ->helperText('Up to 240 characters.')
                                    ->required()
                                    ->maxLength(240)
                                    ->rows(3)
                                    ->live(debounce: 300)
                                    ->disabled(self::sent()),
                            ]),
                        Section::make('Opens')
                            ->schema([
                                Select::make('destination')
                                    ->label('Opens')
                                    ->options(self::destinationOptions())
                                    ->default(AnnouncementDestination::None->value)
                                    ->required()
                                    ->selectablePlaceholder(false)
                                    ->live()
                                    ->disabled(self::sent()),
                                TextInput::make('verse_key')
                                    ->label('Ayah')
                                    ->placeholder('2:255')
                                    ->helperText('Surah:ayah, for Tafsir and Ayah.')
                                    ->maxLength(7)
                                    ->visible(static fn (Get $get): bool => self::destination($get)?->needsVerse() ?? false)
                                    ->required(static fn (Get $get): bool => self::destination($get)?->needsVerse() ?? false)
                                    ->rule(new ValidVerseKey)
                                    ->disabled(self::sent()),
                            ]),
                    ]),
                Section::make('Preview')
                    ->columnSpan(1)
                    ->schema([
                        Placeholder::make('preview')
                            ->hiddenLabel()
                            ->content(static fn (Get $get): View => view('filament.notification-preview', [
                                'titleAr' => (string) $get('title_ar'),
                                'bodyAr' => (string) $get('body_ar'),
                                'titleEn' => (string) $get('title_en'),
                                'bodyEn' => (string) $get('body_en'),
                            ])),
                    ]),
            ]);
    }

    /**
     * Clears the ayah when the destination does not use one, so no stale verse is stored or sent.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public static function normalise(array $data): array
    {
        $destination = AnnouncementDestination::tryFrom((string) ($data['destination'] ?? ''));

        if ($destination === null || ! $destination->needsVerse()) {
            $data['verse_key'] = null;
        }

        return $data;
    }

    /**
     * Fields of a message that has left the draft state are read-only.
     */
    private static function sent(): Closure
    {
        return static fn (?Broadcast $record): bool => $record instanceof Broadcast && $record->status !== BroadcastStatus::Draft;
    }

    private static function destination(Get $get): ?AnnouncementDestination
    {
        $value = $get('destination');

        return $value instanceof AnnouncementDestination ? $value : AnnouncementDestination::tryFrom((string) $value);
    }

    /**
     * @return array<string, string>
     */
    private static function destinationOptions(): array
    {
        return [
            AnnouncementDestination::None->value => 'The app only',
            AnnouncementDestination::Tafsir->value => 'Tafsir',
            AnnouncementDestination::Ayah->value => 'Ayah',
            AnnouncementDestination::Seerah->value => 'Seerah',
            AnnouncementDestination::Hadith->value => 'Hadith',
            AnnouncementDestination::Azkar->value => 'Azkar',
            AnnouncementDestination::Duas->value => 'Duas',
            AnnouncementDestination::PrayerGuide->value => 'Prayer guide',
            AnnouncementDestination::Salah->value => 'Salah tab',
            AnnouncementDestination::DailyGoals->value => 'Daily goals',
            AnnouncementDestination::ReaderSettings->value => 'Reader settings',
            AnnouncementDestination::Discover->value => 'Discover',
            AnnouncementDestination::Quiz->value => 'Quiz',
            AnnouncementDestination::Rewards->value => 'Badges',
            AnnouncementDestination::Fiqh->value => 'Fiqh assistant',
        ];
    }
}
