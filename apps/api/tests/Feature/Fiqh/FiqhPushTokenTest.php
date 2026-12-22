<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Http;
use Tests\Support\FiqhFixture;

const FIQH_PUSH_TOKEN = 'ExponentPushToken[abc_DEF-123]';

const FIQH_PUSH_START_URL = FiqhFixture::BASE_URL.'/ask';

/**
 * The push token and locale go to the service only when a token is sent (ADR 0132). Each test makes at most six
 * requests, so the per-minute limit never applies.
 */
beforeEach(function (): void {
    config([
        'fiqh.enabled' => true,
        'fiqh.url' => FiqhFixture::BASE_URL,
        'fiqh.key' => FiqhFixture::KEY,
        'fiqh.attestation.allow_stub' => true,
        'fiqh.attestation.pepper' => 'test-pepper-not-real',
    ]);

    Http::fake([FIQH_PUSH_START_URL => Http::response(['id' => FiqhFixture::RUN_ID], 202)]);
});

it('forwards the push token and the locale to the service', function (string $locale): void {
    $body = FiqhFixture::askBody('سؤال تجريبي للاختبار') + ['push_token' => FIQH_PUSH_TOKEN, 'locale' => $locale];

    $this->postJson('/api/v1/fiqh/questions', $body)->assertStatus(202);

    Http::assertSent(fn ($request): bool => $request->url() === FIQH_PUSH_START_URL
        && $request->data()['push_token'] === FIQH_PUSH_TOKEN
        && $request->data()['locale'] === $locale);
})->with(['arabic' => ['ar'], 'english' => ['en']]);

it('sends no push keys when the request has no token, with or without a locale', function (?string $locale): void {
    $body = FiqhFixture::askBody('سؤال تجريبي للاختبار');

    if ($locale !== null) {
        $body['locale'] = $locale;
    }

    $this->postJson('/api/v1/fiqh/questions', $body)->assertStatus(202);

    Http::assertSent(fn ($request): bool => $request->url() === FIQH_PUSH_START_URL
        && ! array_key_exists('push_token', $request->data())
        && ! array_key_exists('locale', $request->data()));
})->with([
    'no locale' => [null],
    'locale only' => ['ar'],
]);

it('answers 422 and sends nothing for a malformed push token', function (string $token): void {
    Http::fake();
    $body = FiqhFixture::askBody('سؤال تجريبي للاختبار') + ['push_token' => $token, 'locale' => 'ar'];

    $this->postJson('/api/v1/fiqh/questions', $body)
        ->assertUnprocessable()
        ->assertJsonPath('code', 'validation_failed')
        ->assertJsonStructure(['errors' => ['push_token']]);

    Http::assertNothingSent();
})->with([
    'wrong prefix' => ['ExpoPushToken[abc]'],
    'empty brackets' => ['ExponentPushToken[]'],
    'missing closing bracket' => ['ExponentPushToken[abc'],
    'a space inside' => ['ExponentPushToken[ab c]'],
    'a trailing newline' => ["ExponentPushToken[abc]\n"],
    'over-long' => ['ExponentPushToken['.str_repeat('a', 221).']'],
]);

it('answers 422 and sends nothing for a push token that is not text', function (mixed $token): void {
    Http::fake();
    $body = FiqhFixture::askBody('سؤال تجريبي للاختبار') + ['push_token' => $token, 'locale' => 'ar'];

    $this->postJson('/api/v1/fiqh/questions', $body)
        ->assertUnprocessable()
        ->assertJsonStructure(['errors' => ['push_token']]);

    Http::assertNothingSent();
})->with([
    'a list' => [[FIQH_PUSH_TOKEN]],
    'a number' => [42],
]);

it('answers 422 and sends nothing when a push token has no locale', function (): void {
    Http::fake();
    $body = FiqhFixture::askBody('سؤال تجريبي للاختبار') + ['push_token' => FIQH_PUSH_TOKEN];

    $this->postJson('/api/v1/fiqh/questions', $body)
        ->assertUnprocessable()
        ->assertJsonStructure(['errors' => ['locale']]);

    Http::assertNothingSent();
});

it('answers 422 and sends nothing for a locale that is not ar or en', function (): void {
    Http::fake();
    $body = FiqhFixture::askBody('سؤال تجريبي للاختبار') + ['push_token' => FIQH_PUSH_TOKEN, 'locale' => 'fr'];

    $this->postJson('/api/v1/fiqh/questions', $body)
        ->assertUnprocessable()
        ->assertJsonStructure(['errors' => ['locale']]);

    Http::assertNothingSent();
});
