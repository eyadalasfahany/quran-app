<?php

declare(strict_types=1);

namespace App\Filament\Resources\Announcements\Schemas;

use App\Domains\Announcements\Enums\AnnouncementDestination;
use App\Domains\Announcements\Rules\ValidVerseKey;
use App\Domains\Announcements\Services\AnnouncementImageStore;
use Closure;
use Filament\Forms\Components\DateTimePicker;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Group;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Tabs;
use Filament\Schemas\Components\Tabs\Tab;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Livewire\Features\SupportFileUploads\TemporaryUploadedFile;
use SplFileInfo;

/**
 * The «What's new» form (ADR 0103, Revision 1): a release note with a title, an optional intro and image, and 1–6 ordered
 * items. Copy is UI text by the developer, never religious text. Arabic and English are both required for every title and
 * line; the intro is optional but needs both languages when given.
 */
final class AnnouncementForm
{
    public const int MAX_ITEMS = 6;

    public static function configure(Schema $schema): Schema
    {
        return $schema
            ->columns(3)
            ->components([
                Group::make([
                    Tabs::make('Language')->tabs([
                        Tab::make('Arabic')->schema(self::headerFields('ar', 'en', 'rtl')),
                        Tab::make('English')->schema(self::headerFields('en', 'ar', 'ltr')),
                    ]),
                    Section::make('Items')
                        ->description('1 to '.self::MAX_ITEMS.' rows, in the order the app lists them. Drag to reorder.')
                        ->schema([
                            Repeater::make('items')
                                ->hiddenLabel()
                                ->relationship()
                                ->orderColumn('position')
                                ->reorderable()
                                ->minItems(1)
                                ->maxItems(self::MAX_ITEMS)
                                ->defaultItems(1)
                                ->addActionLabel('Add item')
                                ->itemLabel(static fn (array $state): ?string => is_string($state['title_en'] ?? null) ? $state['title_en'] : null)
                                ->schema(self::itemFields()),
                        ]),
                    Section::make()
                        ->columns(2)
                        ->schema([
                            Toggle::make('is_published')
                                ->label('Published')
                                ->helperText('Off keeps it a draft.')
                                ->columnSpanFull(),
                            DateTimePicker::make('starts_at')
                                ->label('Starts')
                                ->helperText('Times are in UTC.')
                                ->seconds(false),
                            DateTimePicker::make('ends_at')
                                ->label('Ends')
                                ->helperText('Times are in UTC.')
                                ->placeholder('Optional')
                                ->seconds(false)
                                ->after('starts_at'),
                        ]),
                ])->columnSpan(2),
                Section::make()
                    ->columnSpan(1)
                    ->schema([
                        FileUpload::make('image_key')
                            ->label('Image')
                            ->helperText('JPEG, PNG or WebP, up to 2 MB. Optional. Saved as WebP, at most 1600 px wide.')
                            ->disk('r2')
                            ->visibility('private')
                            ->acceptedFileTypes(['image/jpeg', 'image/png', 'image/webp'])
                            ->maxSize(2048)
                            ->rule(static fn (): Closure => static function (string $attribute, mixed $value, Closure $fail): void {
                                $rejection = $value instanceof SplFileInfo ? app(AnnouncementImageStore::class)->rejection($value) : null;

                                if ($rejection !== null) {
                                    $fail($rejection);
                                }
                            })
                            ->saveUploadedFileUsing(static fn (TemporaryUploadedFile $file): string => app(AnnouncementImageStore::class)->store($file))
                            // The browser loads the preview from this origin: the R2 public host sends no CORS headers, so
                            // FilePond's fetch of it never finished («Waiting for size»).
                            ->getUploadedFileUsing(static fn (string $file): array => [
                                'name' => basename($file),
                                'size' => 0,
                                'type' => 'image/webp',
                                'url' => route('filament.admin.announcement-image', ['hash' => self::imageHash($file)]),
                            ]),
                    ]),
            ]);
    }

    /**
     * @return list<TextInput>
     */
    private static function headerFields(string $language, string $other, string $direction): array
    {
        return [
            TextInput::make("title_{$language}")
                ->label('Title')
                ->helperText('Up to 80 characters.')
                ->required()
                ->maxLength(80)
                ->extraInputAttributes(['dir' => $direction]),
            TextInput::make("intro_{$language}")
                ->label('Intro')
                ->helperText('Optional, one line, up to 160 characters. Give it in both languages or neither.')
                ->maxLength(160)
                ->requiredWith("intro_{$other}")
                ->extraInputAttributes(['dir' => $direction]),
        ];
    }

    /**
     * @return list<Grid>
     */
    private static function itemFields(): array
    {
        return [
            Grid::make(2)->schema([
                TextInput::make('title_ar')
                    ->label('Title (Arabic)')
                    ->required()
                    ->maxLength(40)
                    ->extraInputAttributes(['dir' => 'rtl']),
                TextInput::make('title_en')
                    ->label('Title (English)')
                    ->required()
                    ->maxLength(40)
                    ->live(onBlur: true),
                TextInput::make('body_ar')
                    ->label('Line (Arabic)')
                    ->required()
                    ->maxLength(120)
                    ->extraInputAttributes(['dir' => 'rtl']),
                TextInput::make('body_en')
                    ->label('Line (English)')
                    ->required()
                    ->maxLength(120),
                Select::make('destination')
                    ->label('Opens')
                    ->options(self::destinationOptions())
                    ->default(AnnouncementDestination::None->value)
                    ->required()
                    ->selectablePlaceholder(false)
                    ->live(),
                TextInput::make('verse_key')
                    ->label('Ayah')
                    ->placeholder('2:255')
                    ->helperText('Surah:ayah, for Tafsir and Ayah.')
                    ->maxLength(7)
                    ->visible(static fn (Get $get): bool => self::destination($get)?->needsVerse() ?? false)
                    ->required(static fn (Get $get): bool => self::destination($get)?->needsVerse() ?? false)
                    ->rule(new ValidVerseKey),
            ]),
        ];
    }

    /**
     * The preview route takes the content hash only, so it can never name another object in the bucket.
     */
    private static function imageHash(string $key): string
    {
        return preg_match('/^announcements\/([0-9a-f]{64})\.webp$/', $key, $matches) === 1 ? $matches[1] : str_repeat('0', 64);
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
            AnnouncementDestination::None->value => 'Nothing (row not tappable)',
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
