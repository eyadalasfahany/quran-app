<?php

declare(strict_types=1);

namespace App\Filament\Resources\Notifications\Pages;

use App\Domains\Notifications\Models\Broadcast;
use App\Filament\Resources\Notifications\NotificationResource;
use App\Filament\Resources\Notifications\Pages\Concerns\HasNotificationActions;
use App\Filament\Resources\Notifications\Schemas\BroadcastForm;
use Filament\Actions\Action;
use Filament\Resources\Pages\CreateRecord;

final class CreateNotification extends CreateRecord
{
    use HasNotificationActions;

    protected static string $resource = NotificationResource::class;

    protected static ?string $title = 'New notification';

    protected function persistForSend(): Broadcast
    {
        $data = $this->mutateFormDataBeforeCreate($this->form->getState());

        /** @var Broadcast $broadcast */
        $broadcast = Broadcast::query()->create($data);

        return $broadcast;
    }

    protected function mutateFormDataBeforeCreate(array $data): array
    {
        return BroadcastForm::normalise($data);
    }

    protected function getHeaderActions(): array
    {
        return [
            $this->sendTestAction(),
            $this->sendAction(),
        ];
    }

    protected function getCreateFormAction(): Action
    {
        return parent::getCreateFormAction()->label('Save draft');
    }
}
