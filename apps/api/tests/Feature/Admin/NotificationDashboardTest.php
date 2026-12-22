<?php

declare(strict_types=1);

use App\Domains\Notifications\Enums\PushLocale;
use App\Domains\Notifications\Enums\PushPlatform;
use App\Domains\Notifications\Models\PushSubscription;
use App\Filament\Widgets\PushReachWidget;
use App\Models\User;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    config(['admin.emails' => ['admin@example.com']]);

    $this->actingAs(User::factory()->create([
        'email' => 'admin@example.com',
        'app_authentication_secret' => 'JBSWY3DPEHPK3PXP',
    ]));

    PushSubscription::factory()->count(3)->create(['platform' => PushPlatform::Ios, 'locale' => PushLocale::Arabic]);
    PushSubscription::factory()->count(2)->create(['platform' => PushPlatform::Android, 'locale' => PushLocale::English]);
});

it('shows the reachable phones by total, platform and language', function (): void {
    Livewire::test(PushReachWidget::class)
        ->assertSee('Phones you can reach')
        ->assertSee('5')
        ->assertSee('iPhone / Android')
        ->assertSee('3 / 2')
        ->assertSee('Arabic / English');
});

it('puts the reach widget on the dashboard and keeps tokens off it', function (): void {
    $token = PushSubscription::query()->value('token');

    expect(Filament::getPanel('admin')->getWidgets())->toContain(PushReachWidget::class);

    $this->get('/admin')
        ->assertOk()
        ->assertDontSee($token);
});
