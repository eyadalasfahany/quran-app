<?php

declare(strict_types=1);

namespace App\Filament\Resources\Notifications\Pages\Concerns;

use App\Domains\Announcements\Enums\AnnouncementDestination;
use App\Domains\Notifications\Enums\PushLocale;
use App\Domains\Notifications\Models\Broadcast;
use App\Domains\Notifications\Services\BroadcastService;
use App\Domains\Notifications\Services\PushSubscriptionService;
use App\Filament\Resources\Notifications\NotificationResource;
use App\Integrations\Expo\ExpoRequestException;
use App\Support\Rules\ExpoPushToken;
use Filament\Actions\Action;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Notifications\Notification;

/**
 * The Send and Send test actions. Send validates and saves the form first, so what the confirmation shows is what goes out.
 */
trait HasNotificationActions
{
    /**
     * Validates and stores the form as a draft, and returns it. Creating and editing differ only here.
     */
    abstract protected function persistForSend(): Broadcast;

    protected function sendAction(): Action
    {
        return Action::make('send')
            ->label('Send')
            ->color('primary')
            ->requiresConfirmation()
            ->modalHeading('Send this notification?')
            ->modalDescription(fn (): string => $this->reachablePhones().' will receive this. A sent notification cannot be edited or sent again.')
            ->modalSubmitActionLabel('Send')
            ->disabled(fn (): bool => $this->reachablePhonesCount() === 0)
            ->action(function (): void {
                $broadcast = $this->persistForSend();

                if (! app(BroadcastService::class)->start($broadcast)) {
                    Notification::make()->warning()->title('This notification was already sent.')->send();

                    return;
                }

                Notification::make()->success()->title('Sending started.')->send();

                $this->redirect(NotificationResource::getUrl('edit', ['record' => $broadcast]));
            });
    }

    protected function sendTestAction(): Action
    {
        return Action::make('sendTest')
            ->label('Send test')
            ->color('gray')
            ->modalHeading('Send a test')
            ->modalDescription('Sends the text above to one phone. Nothing is saved, and the token is not kept.')
            ->modalSubmitActionLabel('Send test')
            ->schema([
                TextInput::make('token')
                    ->label('Expo push token')
                    ->helperText('From a development build.')
                    ->password()
                    ->required()
                    ->rules(ExpoPushToken::rules()),
                Select::make('locale')
                    ->label('Language')
                    ->options(['ar' => 'Arabic', 'en' => 'English'])
                    ->default('ar')
                    ->required(),
            ])
            ->action(function (array $data): void {
                $state = $this->form->getState();

                $destination = AnnouncementDestination::from((string) $state['destination']);
                $draft = new Broadcast([
                    'title_ar' => $state['title_ar'],
                    'title_en' => $state['title_en'],
                    'body_ar' => $state['body_ar'],
                    'body_en' => $state['body_en'],
                    'destination' => $destination,
                    'verse_key' => $destination->needsVerse() ? $state['verse_key'] : null,
                ]);

                try {
                    $outcome = app(BroadcastService::class)->sendTest($draft, (string) $data['token'], PushLocale::from((string) $data['locale']));
                } catch (ExpoRequestException) {
                    Notification::make()->danger()->title('Expo could not send the test.')->send();

                    return;
                }

                if ($outcome->accepted) {
                    Notification::make()->success()->title('Test sent. Expo accepted it.')->send();

                    return;
                }

                Notification::make()->danger()->title('Expo did not accept the test ('.$outcome->errorCode.').')->send();
            });
    }

    private function reachablePhonesCount(): int
    {
        return app(PushSubscriptionService::class)->reach()->total;
    }

    private function reachablePhones(): string
    {
        $count = $this->reachablePhonesCount();

        return number_format($count).' '.($count === 1 ? 'phone' : 'phones');
    }
}
