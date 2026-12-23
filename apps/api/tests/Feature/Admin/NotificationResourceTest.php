<?php

declare(strict_types=1);

use App\Domains\Notifications\Enums\BroadcastStatus;
use App\Domains\Notifications\Models\Broadcast;
use App\Domains\Notifications\Models\PushSubscription;
use App\Filament\Resources\Notifications\NotificationResource;
use App\Filament\Resources\Notifications\Pages\CreateNotification;
use App\Filament\Resources\Notifications\Pages\EditNotification;
use App\Filament\Resources\Notifications\Pages\ListNotifications;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Livewire\Livewire;
use Tests\Support\ExpoFake;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    Cache::flush();
    CarbonImmutable::setTestNow('2026-12-22 10:00:00');
    config(['admin.emails' => ['admin@example.com']]);

    $this->actingAs(User::factory()->create([
        'email' => 'admin@example.com',
        'app_authentication_secret' => 'JBSWY3DPEHPK3PXP',
    ]));
});

afterEach(function (): void {
    CarbonImmutable::setTestNow();
});

/**
 * @return array<string, mixed>
 */
function notificationForm(array $overrides = []): array
{
    return array_merge([
        'title_ar' => 'عنوان تجريبي',
        'body_ar' => 'نص تجريبي ١ — ليس خبرًا',
        'title_en' => 'FIXTURE notification 1',
        'body_en' => 'FIXTURE body 1 — not news',
        'destination' => 'none',
        'verse_key' => null,
    ], $overrides);
}

it('lists notifications under Notifications', function (): void {
    $broadcast = Broadcast::factory()->sent()->create();

    Livewire::test(ListNotifications::class)
        ->assertOk()
        ->assertCanSeeTableRecords([$broadcast]);
});

it('saves a draft in both languages without sending it', function (): void {
    Http::fake(ExpoFake::acceptAll());

    Livewire::test(CreateNotification::class)
        ->fillForm(notificationForm())
        ->call('create')
        ->assertHasNoFormErrors();

    $broadcast = Broadcast::query()->sole();

    expect($broadcast->status)->toBe(BroadcastStatus::Draft)
        ->and($broadcast->title_en)->toBe('FIXTURE notification 1')
        ->and($broadcast->recipients)->toBe(0);
    Http::assertNothingSent();
});

it('requires all four texts and the length limits', function (): void {
    Livewire::test(CreateNotification::class)
        ->fillForm(notificationForm(['body_en' => null, 'title_ar' => str_repeat('x', 81)]))
        ->call('create')
        ->assertHasFormErrors(['body_en' => 'required', 'title_ar' => 'max']);

    expect(Broadcast::query()->count())->toBe(0);
});

it('requires a verse key for Tafsir and rejects an ayah that does not exist', function (): void {
    Livewire::test(CreateNotification::class)
        ->fillForm(notificationForm(['destination' => 'tafsir']))
        ->call('create')
        ->assertHasFormErrors(['verse_key' => 'required']);

    Livewire::test(CreateNotification::class)
        ->fillForm(notificationForm(['destination' => 'ayah', 'verse_key' => '115:1']))
        ->call('create')
        ->assertHasFormErrors(['verse_key']);

    expect(Broadcast::query()->count())->toBe(0);
});

it('disables Send when no phone has agreed', function (): void {
    Livewire::test(CreateNotification::class)
        ->assertActionDisabled('send');
});

it('states the number of phones in the confirmation and sends what was saved', function (): void {
    Http::fake(ExpoFake::acceptAll());
    PushSubscription::factory()->count(2)->create();

    $page = Livewire::test(CreateNotification::class)
        ->fillForm(notificationForm())
        ->assertActionEnabled('send');

    $send = collect($page->instance()->getCachedHeaderActions())->first(fn ($action): bool => $action->getName() === 'send');

    expect($send->getModalDescription())->toStartWith('2 phones will receive this.');

    $page->callAction('send');

    $broadcast = Broadcast::query()->sole();

    expect($broadcast->status)->toBe(BroadcastStatus::Sent)
        ->and($broadcast->recipients)->toBe(2)
        ->and($broadcast->accepted)->toBe(2)
        ->and($broadcast->title_en)->toBe('FIXTURE notification 1');
});

it('keeps a sent message read-only, with no Send or Delete', function (): void {
    $sent = Broadcast::factory()->sent()->create();

    $page = Livewire::test(EditNotification::class, ['record' => $sent->getRouteKey()])
        ->assertOk();

    expect($page->instance()->getCachedHeaderActions())->toBe([]);

    expect(NotificationResource::canDelete($sent))->toBeFalse();
});

it('sends a test to one token in the chosen language, and stores nothing', function (): void {
    Http::fake(ExpoFake::acceptAll());
    PushSubscription::factory()->create();
    $token = 'ExponentPushToken[FIXTURE-test-token]';

    Livewire::test(CreateNotification::class)
        ->fillForm(notificationForm())
        ->callAction('sendTest', data: ['token' => $token, 'locale' => 'en'])
        ->assertHasNoActionErrors();

    Http::assertSent(fn (Request $request): bool => $request->url() === ExpoFake::SEND_URL
        && $request->data()[0]['to'] === $token
        && $request->data()[0]['title'] === 'FIXTURE notification 1');

    expect(Broadcast::query()->count())->toBe(0)
        ->and(PushSubscription::query()->count())->toBe(1)
        ->and(PushSubscription::query()->where('token', $token)->exists())->toBeFalse();
});

it('rejects a test token that is not an Expo push token', function (): void {
    Http::fake(ExpoFake::acceptAll());

    Livewire::test(CreateNotification::class)
        ->fillForm(notificationForm())
        ->callAction('sendTest', data: ['token' => 'not-a-token', 'locale' => 'ar'])
        ->assertHasActionErrors(['token']);

    Http::assertNothingSent();
});

it('opens the notifications pages for an admin only', function (): void {
    auth()->logout();

    $this->get('/admin/notifications')->assertRedirect('/admin/login');

    $this->actingAs(User::factory()->create(['email' => 'someone@example.com']))
        ->get('/admin/notifications')
        ->assertForbidden();
});
