<?php

declare(strict_types=1);

use App\Domains\Notifications\Models\PushSubscription;
use Illuminate\Foundation\Testing\RefreshDatabase;

const DELETE_PUSH_TOKEN = 'ExponentPushToken[abc_DEF-123]';

uses(RefreshDatabase::class);

it('removes a known phone and answers 204 with no content', function (): void {
    PushSubscription::factory()->create(['token' => DELETE_PUSH_TOKEN]);

    $this->deleteJson('/api/v1/push-subscription', ['token' => DELETE_PUSH_TOKEN])
        ->assertNoContent()
        ->assertHeader('Cache-Control', 'no-store, private');

    expect(PushSubscription::query()->count())->toBe(0);
});

it('answers 204 for a token that was never stored, and leaves other phones alone', function (): void {
    PushSubscription::factory()->create(['token' => 'ExponentPushToken[someone_else]']);

    $this->deleteJson('/api/v1/push-subscription', ['token' => DELETE_PUSH_TOKEN])->assertNoContent();

    expect(PushSubscription::query()->count())->toBe(1);
});

it('does not remove a phone when only the case of its token differs', function (): void {
    PushSubscription::factory()->create(['token' => DELETE_PUSH_TOKEN]);

    $this->deleteJson('/api/v1/push-subscription', ['token' => 'ExponentPushToken[ABC_def-123]'])->assertNoContent();

    expect(PushSubscription::query()->where('token', DELETE_PUSH_TOKEN)->exists())->toBeTrue();
});

it('reads the token from the JSON body and never from the URL', function (): void {
    PushSubscription::factory()->create(['token' => DELETE_PUSH_TOKEN]);

    $this->deleteJson('/api/v1/push-subscription?token='.DELETE_PUSH_TOKEN)
        ->assertUnprocessable()
        ->assertJsonStructure(['errors' => ['token']]);

    expect(PushSubscription::query()->count())->toBe(1);
});
