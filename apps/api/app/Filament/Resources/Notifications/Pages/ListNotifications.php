<?php

declare(strict_types=1);

namespace App\Filament\Resources\Notifications\Pages;

use App\Filament\Resources\Notifications\NotificationResource;
use Filament\Actions\CreateAction;
use Filament\Resources\Pages\ListRecords;
use Filament\Support\Icons\Heroicon;
use Illuminate\Contracts\View\View;

final class ListNotifications extends ListRecords
{
    protected static string $resource = NotificationResource::class;

    protected static ?string $title = 'Notifications';

    public function getBreadcrumbs(): array
    {
        return ['Admin panel'];
    }

    public function getFooter(): View
    {
        return view('filament.notifications-footer');
    }

    protected function getHeaderActions(): array
    {
        return [
            CreateAction::make()->label('New notification')->icon(Heroicon::Plus),
        ];
    }
}
