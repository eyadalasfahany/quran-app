<?php

declare(strict_types=1);

namespace App\Filament\Resources\Notifications\Pages;

use App\Domains\Notifications\Enums\BroadcastStatus;
use App\Domains\Notifications\Models\Broadcast;
use App\Domains\Notifications\Services\BroadcastService;
use App\Filament\Resources\Notifications\NotificationResource;
use App\Filament\Resources\Notifications\Pages\Concerns\HasNotificationActions;
use App\Filament\Resources\Notifications\Schemas\BroadcastForm;
use Filament\Actions\Action;
use Filament\Actions\DeleteAction;
use Filament\Resources\Pages\EditRecord;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\ValidationException;

final class EditNotification extends EditRecord
{
    use HasNotificationActions;

    protected static string $resource = NotificationResource::class;

    protected static ?string $title = 'Notification';

    protected function persistForSend(): Broadcast
    {
        $this->save(shouldRedirect: false, shouldSendSavedNotification: false);

        /** @var Broadcast $broadcast */
        $broadcast = $this->getRecord();

        return $broadcast;
    }

    protected function mutateFormDataBeforeSave(array $data): array
    {
        return BroadcastForm::normalise($data);
    }

    /**
     * Only a draft can change. A sent or sending message is read-only even if its page was open before it was sent.
     */
    protected function handleRecordUpdate(Model $record, array $data): Model
    {
        if (! app(BroadcastService::class)->updateDraft($record->getKey(), $data)) {
            throw ValidationException::withMessages(['title_en' => 'This notification was already sent and cannot be changed.']);
        }

        return $record->refresh();
    }

    protected function getHeaderActions(): array
    {
        if (! $this->isDraft()) {
            return [];
        }

        return [
            $this->sendTestAction(),
            $this->sendAction(),
            DeleteAction::make()->link(),
        ];
    }

    /**
     * @return array<Action>
     */
    protected function getFormActions(): array
    {
        return $this->isDraft() ? [$this->getSaveFormAction()->label('Save draft')] : [];
    }

    private function isDraft(): bool
    {
        $record = $this->getRecord();

        return $record instanceof Broadcast && $record->status === BroadcastStatus::Draft;
    }
}
