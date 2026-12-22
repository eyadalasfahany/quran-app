<?php

declare(strict_types=1);

use App\Domains\Notifications\Data\PushSubscriptionData;
use App\Domains\Notifications\Enums\PushLocale;
use App\Domains\Notifications\Enums\PushPlatform;
use App\Domains\Notifications\Models\PushSubscription;
use App\Domains\Notifications\Repositories\Contracts\PushSubscriptionRepository;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;

const PUSH_TOKEN = 'ExponentPushToken[abc_DEF-123]';

uses(RefreshDatabase::class);

beforeEach(function (): void {
    CarbonImmutable::setTestNow('2026-12-22 10:00:00');
});

afterEach(function (): void {
    CarbonImmutable::setTestNow();
});

it('adds a phone with its platform, locale and the current last-seen date, and sends no content', function (): void {
    $this->putJson('/api/v1/push-subscription', [
        'token' => PUSH_TOKEN,
        'platform' => 'ios',
        'locale' => 'ar',
    ])
        ->assertNoContent()
        ->assertHeader('Cache-Control', 'no-store, private');

    $row = PushSubscription::query()->sole();

    expect($row->token)->toBe(PUSH_TOKEN)
        ->and($row->platform)->toBe(PushPlatform::Ios)
        ->and($row->locale)->toBe(PushLocale::Arabic)
        ->and($row->last_seen_at->format('Y-m-d H:i:s'))->toBe('2026-12-22 10:00:00');
});

it('refreshes a known token in place: one row with the new platform, locale and date', function (): void {
    PushSubscription::factory()->create([
        'token' => PUSH_TOKEN,
        'platform' => PushPlatform::Android,
        'locale' => PushLocale::English,
        'last_seen_at' => now()->subDays(30),
    ]);

    $this->putJson('/api/v1/push-subscription', [
        'token' => PUSH_TOKEN,
        'platform' => 'ios',
        'locale' => 'ar',
    ])->assertNoContent();

    $row = PushSubscription::query()->sole();

    expect($row->platform)->toBe(PushPlatform::Ios)
        ->and($row->locale)->toBe(PushLocale::Arabic)
        ->and($row->last_seen_at->format('Y-m-d H:i:s'))->toBe('2026-12-22 10:00:00');
});

it('keeps tokens that differ only by case as separate phones', function (): void {
    $this->putJson('/api/v1/push-subscription', ['token' => PUSH_TOKEN, 'platform' => 'ios', 'locale' => 'en'])
        ->assertNoContent();
    $this->putJson('/api/v1/push-subscription', ['token' => 'ExponentPushToken[ABC_def-123]', 'platform' => 'android', 'locale' => 'en'])
        ->assertNoContent();

    expect(PushSubscription::query()->count())->toBe(2);
});

it('counts phones by platform and locale', function (): void {
    PushSubscription::factory()->create(['platform' => PushPlatform::Ios, 'locale' => PushLocale::Arabic]);
    PushSubscription::factory()->create(['platform' => PushPlatform::Ios, 'locale' => PushLocale::Arabic]);
    PushSubscription::factory()->create(['platform' => PushPlatform::Android, 'locale' => PushLocale::English]);

    $counts = app(PushSubscriptionRepository::class)->countsByPlatformAndLocale();

    expect($counts)->toHaveCount(2)
        ->toContain(['platform' => 'ios', 'locale' => 'ar', 'total' => 2])
        ->toContain(['platform' => 'android', 'locale' => 'en', 'total' => 1]);
});

it('deletes the rows given by id and leaves the others', function (): void {
    $first = PushSubscription::factory()->create();
    $second = PushSubscription::factory()->create();

    $deleted = app(PushSubscriptionRepository::class)->deleteByIds([$first->id]);

    expect($deleted)->toBe(1)
        ->and(PushSubscription::query()->whereKey($second->id)->exists())->toBeTrue()
        ->and(PushSubscription::query()->whereKey($first->id)->exists())->toBeFalse();
});

it('stores the data object it was given without changes', function (): void {
    app(PushSubscriptionRepository::class)->upsertByToken(
        new PushSubscriptionData(PUSH_TOKEN, PushPlatform::Android, PushLocale::English),
        CarbonImmutable::now(),
    );

    expect(PushSubscription::query()->sole()->token)->toBe(PUSH_TOKEN);
});
