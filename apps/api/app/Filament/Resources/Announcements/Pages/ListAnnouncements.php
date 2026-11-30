<?php

declare(strict_types=1);

namespace App\Filament\Resources\Announcements\Pages;

use App\Filament\Resources\Announcements\AnnouncementResource;
use Filament\Actions\CreateAction;
use Filament\Resources\Pages\ListRecords;
use Filament\Support\Icons\Heroicon;
use Illuminate\Contracts\View\View;

final class ListAnnouncements extends ListRecords
{
    protected static string $resource = AnnouncementResource::class;

    protected static ?string $title = "What's new";

    /**
     * The frame shows an eyebrow, not a trail, above the title.
     *
     * @return array<string>
     */
    public function getBreadcrumbs(): array
    {
        return ['Admin panel'];
    }

    public function getFooter(): View
    {
        return view('filament.announcements-footer');
    }

    protected function getHeaderActions(): array
    {
        return [
            CreateAction::make()->icon(Heroicon::Plus),
        ];
    }
}
