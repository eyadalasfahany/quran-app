<?php

declare(strict_types=1);

use App\Domains\Fiqh\Models\FiqhAttestKey;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\Support\FiqhAttestationFixture;
use Tests\Support\FiqhFixture;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    Http::preventStrayRequests();

    config([
        'fiqh.enabled' => true,
        'fiqh.url' => FiqhFixture::BASE_URL,
        'fiqh.key' => FiqhFixture::KEY,
        'fiqh.attestation.allow_stub' => false,
        'fiqh.attestation.pepper' => 'test-pepper-not-real',
        'fiqh.attestation.bundle_id' => FiqhAttestationFixture::BUNDLE_ID,
        'fiqh.attestation.apple_team_id' => FiqhAttestationFixture::TEAM_ID,
        'fiqh.attestation.apple_environment' => 'production',
        'fiqh.attestation.apple_root_ca' => FiqhAttestationFixture::rootPath(),
    ]);
});

/**
 * Registers an iOS key through the endpoints, as the app does once per install.
 *
 * @return array{key: OpenSSLAsymmetricKey, keyId: string}
 */
function fiqhAppAttestRegister(): array
{
    $challenge = test()->postJson('/api/v1/fiqh/attestation/challenges')->assertCreated()->json('challenge');
    $registration = FiqhAttestationFixture::registration($challenge);

    test()->postJson('/api/v1/fiqh/attestation/keys', $registration['body'])->assertNoContent();

    return ['key' => $registration['key'], 'keyId' => $registration['body']['key_id']];
}

/**
 * @return array{question: string, attestation: array{platform: string, assertion: string}}
 */
function fiqhAppAttestAskBody(string $question, string $platform, string $assertion): array
{
    return ['question' => $question, 'attestation' => ['platform' => $platform, 'assertion' => $assertion]];
}

function fiqhAppAttestAcceptQuestions(): void
{
    Http::fake([FiqhFixture::BASE_URL.'/ask' => Http::response(['id' => FiqhFixture::RUN_ID], 202)]);
}

function fiqhAppAttestStartedDevice(): string
{
    foreach (Http::recorded() as [$request]) {
        if ($request->url() === FiqhFixture::BASE_URL.'/ask' && $request->method() === 'POST') {
            return $request->header('X-Fiqh-Device')[0] ?? '';
        }
    }

    return '';
}

it('accepts an iOS question with a valid assertion and keys the device by the App Attest key id', function (): void {
    ['key' => $key, 'keyId' => $keyId] = fiqhAppAttestRegister();
    fiqhAppAttestAcceptQuestions();
    $question = 'سؤال تجريبي للاختبار';

    $this->postJson('/api/v1/fiqh/questions', fiqhAppAttestAskBody(
        $question,
        'ios',
        FiqhAttestationFixture::assertion($key, $keyId, $question, 1),
    ))->assertStatus(202);

    expect(fiqhAppAttestStartedDevice())->toBe(hash(
        'sha256',
        'test-pepper-not-real'."\x1f".FiqhAttestationFixture::BUNDLE_ID."\x1f".'ios'."\x1f".'appattest:'.$keyId,
    ))
        ->and(FiqhAttestKey::query()->where('key_id', $keyId)->sole()->counter)->toBe(1);
});

it('accepts a later assertion whose counter has grown', function (): void {
    ['key' => $key, 'keyId' => $keyId] = fiqhAppAttestRegister();
    fiqhAppAttestAcceptQuestions();
    $question = 'سؤال تجريبي للاختبار';

    $this->postJson('/api/v1/fiqh/questions', fiqhAppAttestAskBody($question, 'ios', FiqhAttestationFixture::assertion($key, $keyId, $question, 1)))
        ->assertStatus(202);
    $this->postJson('/api/v1/fiqh/questions', fiqhAppAttestAskBody($question, 'ios', FiqhAttestationFixture::assertion($key, $keyId, $question, 2)))
        ->assertStatus(202);

    expect(FiqhAttestKey::query()->where('key_id', $keyId)->sole()->counter)->toBe(2);
});

it('refuses a replayed assertion', function (): void {
    ['key' => $key, 'keyId' => $keyId] = fiqhAppAttestRegister();
    fiqhAppAttestAcceptQuestions();
    $question = 'سؤال تجريبي للاختبار';
    $body = fiqhAppAttestAskBody($question, 'ios', FiqhAttestationFixture::assertion($key, $keyId, $question, 1));

    $this->postJson('/api/v1/fiqh/questions', $body)->assertStatus(202);

    $this->postJson('/api/v1/fiqh/questions', $body)
        ->assertForbidden()
        ->assertJsonPath('code', 'fiqh_device_untrusted');
});

it('refuses an assertion whose counter equals the stored one', function (): void {
    ['key' => $key, 'keyId' => $keyId] = fiqhAppAttestRegister();
    fiqhAppAttestAcceptQuestions();
    $question = 'سؤال تجريبي للاختبار';

    $this->postJson('/api/v1/fiqh/questions', fiqhAppAttestAskBody($question, 'ios', FiqhAttestationFixture::assertion($key, $keyId, $question, 5)))
        ->assertStatus(202);

    $this->postJson('/api/v1/fiqh/questions', fiqhAppAttestAskBody($question, 'ios', FiqhAttestationFixture::assertion($key, $keyId, $question, 5)))
        ->assertForbidden()
        ->assertJsonPath('code', 'fiqh_device_untrusted');

    expect(FiqhAttestKey::query()->where('key_id', $keyId)->sole()->counter)->toBe(5);
});

it('refuses an assertion whose counter is lower than the stored one', function (): void {
    ['key' => $key, 'keyId' => $keyId] = fiqhAppAttestRegister();
    fiqhAppAttestAcceptQuestions();
    $question = 'سؤال تجريبي للاختبار';

    $this->postJson('/api/v1/fiqh/questions', fiqhAppAttestAskBody($question, 'ios', FiqhAttestationFixture::assertion($key, $keyId, $question, 5)))
        ->assertStatus(202);

    $this->postJson('/api/v1/fiqh/questions', fiqhAppAttestAskBody($question, 'ios', FiqhAttestationFixture::assertion($key, $keyId, $question, 4)))
        ->assertForbidden()
        ->assertJsonPath('code', 'fiqh_device_untrusted');
});

it('refuses an iOS assertion that fails a check, without calling the service', function (Closure $build): void {
    ['key' => $key, 'keyId' => $keyId] = fiqhAppAttestRegister();
    Http::fake();
    $question = 'سؤال تجريبي للاختبار';

    ['platform' => $platform, 'assertion' => $assertion] = $build($key, $keyId, $question);

    $this->postJson('/api/v1/fiqh/questions', fiqhAppAttestAskBody($question, $platform, $assertion))
        ->assertForbidden()
        ->assertJsonPath('code', 'fiqh_device_untrusted')
        ->assertHeader('Content-Type', 'application/problem+json');

    Http::assertNothingSent();
})->with([
    'question changed after signing' => [
        fn ($key, $keyId, $question): array => [
            'platform' => 'ios',
            'assertion' => FiqhAttestationFixture::assertion($key, $keyId, $question, 1, ['signedQuestion' => 'سؤال آخر مختلف']),
        ],
    ],
    'key id not registered' => [
        fn ($key, $keyId, $question): array => [
            'platform' => 'ios',
            'assertion' => FiqhAttestationFixture::assertion(
                $other = FiqhAttestationFixture::newKey(),
                FiqhAttestationFixture::keyIdFor($other),
                $question,
                1,
            ),
        ],
    ],
    'signed by another key' => [
        fn ($key, $keyId, $question): array => [
            'platform' => 'ios',
            'assertion' => FiqhAttestationFixture::assertion($key, $keyId, $question, 1, ['signKey' => FiqhAttestationFixture::newKey()]),
        ],
    ],
    'wrong app id' => [
        fn ($key, $keyId, $question): array => [
            'platform' => 'ios',
            'assertion' => FiqhAttestationFixture::assertion($key, $keyId, $question, 1, ['teamId' => 'OTHERTEAM1']),
        ],
    ],
    'platform is android for an App Attest assertion' => [
        fn ($key, $keyId, $question): array => [
            'platform' => 'android',
            'assertion' => FiqhAttestationFixture::assertion($key, $keyId, $question, 1),
        ],
    ],
    'unknown prefix version' => [
        fn ($key, $keyId, $question): array => [
            'platform' => 'ios',
            'assertion' => str_replace('appattest:v1:', 'appattest:v2:', FiqhAttestationFixture::assertion($key, $keyId, $question, 1)),
        ],
    ],
    'no assertion after the key id' => [
        fn ($key, $keyId): array => ['platform' => 'ios', 'assertion' => 'appattest:v1:'.$keyId],
    ],
]);
