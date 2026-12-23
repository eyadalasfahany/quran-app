<?php

declare(strict_types=1);

use App\Domains\Notifications\Models\PushSubscription;
use Illuminate\Foundation\Testing\RefreshDatabase;

const VALID_PUSH_TOKEN = 'ExponentPushToken[abc_DEF-123]';

uses(RefreshDatabase::class);

it('answers 422 without echoing a malformed token, on both routes', function (string $token): void {
    $body = ['token' => $token, 'platform' => 'ios', 'locale' => 'ar'];

    $this->putJson('/api/v1/push-subscription', $body)
        ->assertUnprocessable()
        ->assertHeader('Content-Type', 'application/problem+json')
        ->assertJsonPath('code', 'validation_failed')
        ->assertJsonStructure(['errors' => ['token']])
        ->assertDontSee($token);

    $this->deleteJson('/api/v1/push-subscription', ['token' => $token])
        ->assertUnprocessable()
        ->assertDontSee($token);

    expect(PushSubscription::query()->count())->toBe(0);
})->with([
    'wrong prefix' => ['ExpoPushToken[abc]'],
    'empty brackets' => ['ExponentPushToken[]'],
    'missing closing bracket' => ['ExponentPushToken[abc'],
    'a space inside' => ['ExponentPushToken[ab c]'],
    'over-long' => ['ExponentPushToken['.str_repeat('a', 220).']'],
]);

it('answers 422 for a token that is not text', function (mixed $token): void {
    $this->putJson('/api/v1/push-subscription', ['token' => $token, 'platform' => 'ios', 'locale' => 'ar'])
        ->assertUnprocessable()
        ->assertJsonStructure(['errors' => ['token']]);
})->with([
    'a list' => [[VALID_PUSH_TOKEN]],
    'a number' => [42],
]);

it('answers 422 for a platform that is not ios or android', function (string $platform): void {
    $this->putJson('/api/v1/push-subscription', [
        'token' => VALID_PUSH_TOKEN,
        'platform' => $platform,
        'locale' => 'ar',
    ])
        ->assertUnprocessable()
        ->assertJsonStructure(['errors' => ['platform']]);

    expect(PushSubscription::query()->count())->toBe(0);
})->with(['web', 'IOS', 'windows']);

it('answers 422 for a locale that is not ar or en', function (string $locale): void {
    $this->putJson('/api/v1/push-subscription', [
        'token' => VALID_PUSH_TOKEN,
        'platform' => 'ios',
        'locale' => $locale,
    ])
        ->assertUnprocessable()
        ->assertJsonStructure(['errors' => ['locale']]);

    expect(PushSubscription::query()->count())->toBe(0);
})->with(['fr', 'ar-SA', '']);

it('answers 422 naming every missing field on the add route', function (): void {
    $this->putJson('/api/v1/push-subscription', [])
        ->assertUnprocessable()
        ->assertJsonStructure(['errors' => ['token', 'platform', 'locale']]);
});

it('answers 422 when the token is missing on the remove route', function (): void {
    $this->deleteJson('/api/v1/push-subscription', [])
        ->assertUnprocessable()
        ->assertJsonStructure(['errors' => ['token']]);
});
