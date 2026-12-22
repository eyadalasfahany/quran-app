<?php

declare(strict_types=1);

use App\Integrations\Expo\ExpoPushClient;
use App\Integrations\Expo\ExpoRateLimitedException;
use App\Integrations\Expo\ExpoRequestException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\Support\ExpoFake;

const EXPO_FIXTURE_TOKEN = 'ExponentPushToken[FIXTURE-token-1]';

/**
 * @return array<string, mixed>
 */
function expoFixtureMessage(string $token = EXPO_FIXTURE_TOKEN): array
{
    return ['to' => $token, 'title' => 'FIXTURE title', 'body' => 'FIXTURE body', 'sound' => 'default', 'channelId' => 'news'];
}

it('sends the messages in one request and returns one outcome per message, in order', function (): void {
    Http::fake([ExpoFake::SEND_URL => Http::response(['data' => [
        ['status' => 'ok', 'id' => 'ticket-a'],
        ExpoFake::ticketError('DeviceNotRegistered'),
    ]])]);

    $outcomes = app(ExpoPushClient::class)->send([expoFixtureMessage(), expoFixtureMessage('ExponentPushToken[FIXTURE-token-2]')]);

    expect($outcomes[0]->accepted)->toBeTrue()
        ->and($outcomes[0]->ticketId)->toBe('ticket-a')
        ->and($outcomes[1]->accepted)->toBeFalse()
        ->and($outcomes[1]->errorCode)->toBe('DeviceNotRegistered');

    Http::assertSentCount(1);
    Http::assertSent(fn (Request $request): bool => $request->url() === ExpoFake::SEND_URL && count($request->data()) === 2);
});

it('sends the access token as a bearer header only when one is configured', function (): void {
    Http::fake(ExpoFake::acceptAll());

    config(['services.expo.access_token' => 'FIXTURE-access-token']);
    app(ExpoPushClient::class)->send([expoFixtureMessage()]);

    Http::assertSent(fn (Request $request): bool => $request->hasHeader('Authorization', 'Bearer FIXTURE-access-token'));

    config(['services.expo.access_token' => '']);
    app(ExpoPushClient::class)->send([expoFixtureMessage()]);

    Http::assertSent(fn (Request $request): bool => ! $request->hasHeader('Authorization'));
});

it('refuses more than 100 messages in one request', function (): void {
    Http::fake(ExpoFake::acceptAll());

    expect(fn () => app(ExpoPushClient::class)->send(array_fill(0, 101, expoFixtureMessage())))
        ->toThrow(InvalidArgumentException::class);

    Http::assertNothingSent();
});

it('turns a 429 into a retry with Retry-After, and defaults it when the header is missing', function (): void {
    Http::fake([ExpoFake::SEND_URL => Http::sequence()
        ->push(['errors' => []], 429, ['Retry-After' => '45'])
        ->push([], 429),
    ]);

    foreach ([45, 60] as $expectedSeconds) {
        try {
            app(ExpoPushClient::class)->send([expoFixtureMessage()]);
            $this->fail('Expected ExpoRateLimitedException.');
        } catch (ExpoRateLimitedException $exception) {
            expect($exception->retryAfterSeconds)->toBe($expectedSeconds);
        }
    }
});

it('keeps the status only and never Expo text, which can echo a token', function (): void {
    Http::fake([ExpoFake::SEND_URL => Http::response(['errors' => [['message' => 'FIXTURE says '.EXPO_FIXTURE_TOKEN]]], 500)]);

    try {
        app(ExpoPushClient::class)->send([expoFixtureMessage()]);
        $this->fail('Expected an ExpoRequestException.');
    } catch (ExpoRequestException $exception) {
        expect($exception->status)->toBe(500)
            ->and($exception->getMessage())->not->toContain(EXPO_FIXTURE_TOKEN);
    }
});

it('drops the transport error on a timeout, since it can echo the request', function (): void {
    Http::fake(fn () => throw new ConnectionException('FIXTURE timeout with '.EXPO_FIXTURE_TOKEN));

    try {
        app(ExpoPushClient::class)->send([expoFixtureMessage()]);
        $this->fail('Expected an ExpoRequestException.');
    } catch (ExpoRequestException $exception) {
        expect($exception->getPrevious())->toBeNull()
            ->and($exception->getMessage())->not->toContain(EXPO_FIXTURE_TOKEN);
    }
});

it('reduces an unexpected error code to Unknown', function (): void {
    Http::fake([ExpoFake::SEND_URL => Http::response(['data' => [
        ['status' => 'error', 'message' => 'FIXTURE', 'details' => ['error' => 'Not a code!']],
    ]])]);

    $outcome = app(ExpoPushClient::class)->send([expoFixtureMessage()])[0];

    expect($outcome->errorCode)->toBe('Unknown');
});

it('reads receipts by ticket id and leaves the ones not ready out', function (): void {
    Http::fake([ExpoFake::RECEIPTS_URL => Http::response(['data' => [
        'ticket-a' => ['status' => 'ok'],
        'ticket-b' => ExpoFake::ticketError('DeviceNotRegistered'),
    ]])]);

    $receipts = app(ExpoPushClient::class)->receipts(['ticket-a', 'ticket-b', 'ticket-c']);

    expect(array_keys($receipts))->toBe(['ticket-a', 'ticket-b'])
        ->and($receipts['ticket-a']->accepted)->toBeTrue()
        ->and($receipts['ticket-b']->errorCode)->toBe('DeviceNotRegistered');

    Http::assertSent(fn (Request $request): bool => $request->url() === ExpoFake::RECEIPTS_URL && $request->data() === ['ids' => ['ticket-a', 'ticket-b', 'ticket-c']]);
});

it('refuses more than 1000 receipt ids in one request', function (): void {
    expect(fn () => app(ExpoPushClient::class)->receipts(array_map(fn (int $i): string => 'ticket-'.$i, range(1, 1001))))
        ->toThrow(InvalidArgumentException::class);
});
