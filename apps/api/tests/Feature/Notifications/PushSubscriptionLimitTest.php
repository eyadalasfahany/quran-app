<?php

declare(strict_types=1);

use App\Domains\Notifications\Models\PushSubscription;
use Illuminate\Foundation\Testing\RefreshDatabase;

const LIMIT_PUSH_TOKEN = 'ExponentPushToken[abc_DEF-123]';

uses(RefreshDatabase::class);

it('answers 429 with problem details after 20 calls a minute from one address', function (): void {
    foreach (range(1, 20) as $attempt) {
        $this->putJson('/api/v1/push-subscription', [
            'token' => LIMIT_PUSH_TOKEN,
            'platform' => 'ios',
            'locale' => 'ar',
        ])->assertNoContent();
    }

    $this->putJson('/api/v1/push-subscription', [
        'token' => LIMIT_PUSH_TOKEN,
        'platform' => 'ios',
        'locale' => 'ar',
    ])
        ->assertStatus(429)
        ->assertHeader('Content-Type', 'application/problem+json')
        ->assertDontSee(LIMIT_PUSH_TOKEN);

    expect(PushSubscription::query()->count())->toBe(1);
});

it('shares the 20 calls a minute between the add and the remove routes', function (): void {
    foreach (range(1, 20) as $attempt) {
        $this->deleteJson('/api/v1/push-subscription', ['token' => LIMIT_PUSH_TOKEN])->assertNoContent();
    }

    $this->putJson('/api/v1/push-subscription', [
        'token' => LIMIT_PUSH_TOKEN,
        'platform' => 'ios',
        'locale' => 'ar',
    ])->assertStatus(429);
});
