<?php

declare(strict_types=1);

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\Support\FiqhAttestationFixture;
use Tests\Support\FiqhFixture;

const FIQH_PLAY_QUESTION = 'نص تجريبي للسؤال — ليس حكمًا';

beforeEach(function (): void {
    Http::preventStrayRequests();

    config([
        'fiqh.enabled' => true,
        'fiqh.url' => FiqhFixture::BASE_URL,
        'fiqh.key' => FiqhFixture::KEY,
        'fiqh.attestation.allow_stub' => false,
        'fiqh.attestation.pepper' => 'test-pepper-not-real',
        'fiqh.attestation.bundle_id' => FiqhAttestationFixture::BUNDLE_ID,
        'fiqh.attestation.play_service_account' => FiqhAttestationFixture::playServiceAccount(),
    ]);
});

/**
 * @return array{platform: string, assertion: string}
 */
function fiqhPlayAttestation(string $installId = FiqhAttestationFixture::INSTALL_ID): array
{
    return ['platform' => 'android', 'assertion' => 'playintegrity:v1:'.$installId.':play-token-fixture'];
}

function fiqhPlayAccept(): void
{
    Http::fake([
        'https://oauth2.googleapis.com/token' => Http::response(['access_token' => 'ya29.fixture-token', 'expires_in' => 3600]),
        'https://playintegrity.googleapis.com/*' => Http::response(['tokenPayloadExternal' => FiqhAttestationFixture::playPayload(FIQH_PLAY_QUESTION)]),
        FiqhFixture::BASE_URL.'/ask' => Http::response(['id' => FiqhFixture::RUN_ID], 202),
    ]);
}

/**
 * @return list<Request>
 */
function fiqhPlayRequestsTo(string $prefix): array
{
    $requests = [];

    foreach (Http::recorded() as [$request]) {
        if (str_starts_with($request->url(), $prefix)) {
            $requests[] = $request;
        }
    }

    return $requests;
}

it('accepts an Android question with a verified token and keys the device by the install id', function (): void {
    fiqhPlayAccept();

    $this->postJson('/api/v1/fiqh/questions', ['question' => FIQH_PLAY_QUESTION, 'attestation' => fiqhPlayAttestation()])
        ->assertStatus(202);

    $device = fiqhPlayRequestsTo(FiqhFixture::BASE_URL.'/ask')[0]->header('X-Fiqh-Device')[0] ?? '';

    expect($device)->toBe(hash(
        'sha256',
        'test-pepper-not-real'."\x1f".FiqhAttestationFixture::BUNDLE_ID."\x1f".'android'."\x1f".'playintegrity:'.FiqhAttestationFixture::INSTALL_ID,
    ));
});

it('decodes the token at our package and with the service-account token, ignoring the token_uri in the file', function (): void {
    fiqhPlayAccept();

    $this->postJson('/api/v1/fiqh/questions', ['question' => FIQH_PLAY_QUESTION, 'attestation' => fiqhPlayAttestation()])
        ->assertStatus(202);

    $decode = fiqhPlayRequestsTo('https://playintegrity.googleapis.com/')[0];
    $token = fiqhPlayRequestsTo('https://oauth2.googleapis.com/token')[0];
    $claims = json_decode(base64_decode(strtr(explode('.', (string) $token->data()['assertion'])[1], '-_', '+/')), true);

    expect($decode->url())->toBe('https://playintegrity.googleapis.com/v1/'.FiqhAttestationFixture::BUNDLE_ID.':decodeIntegrityToken')
        ->and($decode->header('Authorization'))->toBe(['Bearer ya29.fixture-token'])
        ->and($decode['integrity_token'])->toBe('play-token-fixture')
        ->and($claims['aud'])->toBe('https://oauth2.googleapis.com/token')
        ->and($claims['scope'])->toBe('https://www.googleapis.com/auth/playintegrity')
        ->and($claims['iss'])->toBe('fixture@fixture-project.iam.gserviceaccount.com');
});

it('caches the Google access token, so a second question makes one token call', function (): void {
    fiqhPlayAccept();

    $body = ['question' => FIQH_PLAY_QUESTION, 'attestation' => fiqhPlayAttestation()];
    $this->postJson('/api/v1/fiqh/questions', $body)->assertStatus(202);
    $this->postJson('/api/v1/fiqh/questions', $body)->assertStatus(202);

    expect(fiqhPlayRequestsTo('https://oauth2.googleapis.com/token'))->toHaveCount(1)
        ->and(fiqhPlayRequestsTo('https://playintegrity.googleapis.com/'))->toHaveCount(2);
});

it('refuses a Play verdict that fails a check, without calling the service', function (Closure $payload): void {
    Http::fake([
        'https://oauth2.googleapis.com/token' => Http::response(['access_token' => 'ya29.fixture-token', 'expires_in' => 3600]),
        'https://playintegrity.googleapis.com/*' => Http::response(['tokenPayloadExternal' => $payload(FIQH_PLAY_QUESTION)]),
    ]);

    $this->postJson('/api/v1/fiqh/questions', ['question' => FIQH_PLAY_QUESTION, 'attestation' => fiqhPlayAttestation()])
        ->assertForbidden()
        ->assertJsonPath('code', 'fiqh_device_untrusted')
        ->assertHeader('Content-Type', 'application/problem+json');

    expect(fiqhPlayRequestsTo(FiqhFixture::BASE_URL.'/ask'))->toBeEmpty();
})->with([
    'another package name' => [fn (string $q): array => FiqhAttestationFixture::playPayload($q, ['requestDetails' => ['requestPackageName' => 'com.example.other']])],
    'app integrity for another package' => [fn (string $q): array => FiqhAttestationFixture::playPayload($q, ['appIntegrity' => ['packageName' => 'com.example.other']])],
    'request hash of another question' => [fn (string $q): array => FiqhAttestationFixture::playPayload($q, ['requestDetails' => ['requestHash' => hash('sha256', 'another question')]])],
    'request hash missing' => [fn (string $q): array => FiqhAttestationFixture::playPayload($q, ['requestDetails' => ['requestHash' => null]])],
    'timestamp 11 minutes old' => [fn (string $q): array => FiqhAttestationFixture::playPayload($q, ['requestDetails' => ['timestampMillis' => (string) (FiqhAttestationFixture::nowMilliseconds() - 11 * 60 * 1000)]])],
    'timestamp 2 minutes ahead' => [fn (string $q): array => FiqhAttestationFixture::playPayload($q, ['requestDetails' => ['timestampMillis' => (string) (FiqhAttestationFixture::nowMilliseconds() + 2 * 60 * 1000)]])],
    'timestamp of the wrong type' => [fn (string $q): array => FiqhAttestationFixture::playPayload($q, ['requestDetails' => ['timestampMillis' => 1.5]])],
    'app verdict not PLAY_RECOGNIZED' => [fn (string $q): array => FiqhAttestationFixture::playPayload($q, ['appIntegrity' => ['appRecognitionVerdict' => 'UNRECOGNIZED_VERSION']])],
    'app verdict cleared' => [fn (string $q): array => FiqhAttestationFixture::playPayload($q, ['appIntegrity' => ['appRecognitionVerdict' => null]])],
    // array_replace (not the recursive one) replaces the whole list, so an empty list really clears the verdict.
    'device verdict without device integrity' => [fn (string $q): array => array_replace(FiqhAttestationFixture::playPayload($q), ['deviceIntegrity' => ['deviceRecognitionVerdict' => ['MEETS_BASIC_INTEGRITY']]])],
    'device verdict cleared' => [fn (string $q): array => array_replace(FiqhAttestationFixture::playPayload($q), ['deviceIntegrity' => ['deviceRecognitionVerdict' => []]])],
    'request details missing' => [fn (string $q): array => array_diff_key(FiqhAttestationFixture::playPayload($q), ['requestDetails' => true])],
]);

it('refuses a token Google rejects with 400', function (): void {
    FiqhAttestationFixture::fakeGoogle(null, 400);

    $this->postJson('/api/v1/fiqh/questions', ['question' => FIQH_PLAY_QUESTION, 'attestation' => fiqhPlayAttestation()])
        ->assertForbidden()
        ->assertJsonPath('code', 'fiqh_device_untrusted');
});

it('answers 503 fiqh_agent_unavailable, never a pass, when Google does not answer', function (int $status): void {
    FiqhAttestationFixture::fakeGoogle(null, $status);

    $this->postJson('/api/v1/fiqh/questions', ['question' => FIQH_PLAY_QUESTION, 'attestation' => fiqhPlayAttestation()])
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');

    expect(fiqhPlayRequestsTo(FiqhFixture::BASE_URL.'/ask'))->toBeEmpty();
})->with([
    'server error' => [500],
    'unauthorized' => [401],
    'forbidden' => [403],
    'too many requests' => [429],
]);

it('answers 503 when the connection to Google fails', function (): void {
    Http::fake([
        'https://oauth2.googleapis.com/token' => Http::response(['access_token' => 'ya29.fixture-token', 'expires_in' => 3600]),
        'https://playintegrity.googleapis.com/*' => fn () => throw new ConnectionException('timed out'),
    ]);

    $this->postJson('/api/v1/fiqh/questions', ['question' => FIQH_PLAY_QUESTION, 'attestation' => fiqhPlayAttestation()])
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
});

it('answers 503 when the token exchange with Google fails', function (): void {
    Http::fake([
        'https://oauth2.googleapis.com/token' => Http::response(['error' => 'invalid_grant'], 400),
        'https://playintegrity.googleapis.com/*' => Http::response(['tokenPayloadExternal' => FiqhAttestationFixture::playPayload(FIQH_PLAY_QUESTION)]),
    ]);

    $this->postJson('/api/v1/fiqh/questions', ['question' => FIQH_PLAY_QUESTION, 'attestation' => fiqhPlayAttestation()])
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
});

it('answers 503 when no service account is configured', function (): void {
    config(['fiqh.attestation.play_service_account' => '']);
    fiqhPlayAccept();

    $this->postJson('/api/v1/fiqh/questions', ['question' => FIQH_PLAY_QUESTION, 'attestation' => fiqhPlayAttestation()])
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');

    expect(fiqhPlayRequestsTo('https://oauth2.googleapis.com/token'))->toBeEmpty();
});

it('answers 503 when the configured service account is not usable', function (): void {
    config(['fiqh.attestation.play_service_account' => base64_encode('{"client_email":"x@example.com"}')]);
    fiqhPlayAccept();

    $this->postJson('/api/v1/fiqh/questions', ['question' => FIQH_PLAY_QUESTION, 'attestation' => fiqhPlayAttestation()])
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
});

it('refuses an install id outside the allowed shape', function (string $installId): void {
    Http::fake();

    $this->postJson('/api/v1/fiqh/questions', [
        'question' => FIQH_PLAY_QUESTION,
        'attestation' => fiqhPlayAttestation(installId: $installId),
    ])
        ->assertForbidden()
        ->assertJsonPath('code', 'fiqh_device_untrusted');

    Http::assertNothingSent();
})->with([
    'too short' => [str_repeat('a', 15)],
    'too long' => [str_repeat('a', 65)],
    'with a space' => ['install id with space'],
]);

it('refuses a Play token sent from iOS', function (): void {
    Http::fake();

    $this->postJson('/api/v1/fiqh/questions', [
        'question' => FIQH_PLAY_QUESTION,
        'attestation' => ['platform' => 'ios', 'assertion' => 'playintegrity:v1:'.FiqhAttestationFixture::INSTALL_ID.':play-token-fixture'],
    ])
        ->assertForbidden()
        ->assertJsonPath('code', 'fiqh_device_untrusted');

    Http::assertNothingSent();
});

it('still accepts the stub when it is allowed, with the same opaque id as before', function (): void {
    config(['fiqh.attestation.allow_stub' => true]);
    Http::fake([FiqhFixture::BASE_URL.'/ask' => Http::response(['id' => FiqhFixture::RUN_ID], 202)]);

    $this->postJson('/api/v1/fiqh/questions', FiqhFixture::askBody(FIQH_PLAY_QUESTION))->assertStatus(202);

    $device = fiqhPlayRequestsTo(FiqhFixture::BASE_URL.'/ask')[0]->header('X-Fiqh-Device')[0] ?? '';

    expect($device)->toBe(hash(
        'sha256',
        'test-pepper-not-real'."\x1f".FiqhAttestationFixture::BUNDLE_ID."\x1f".'ios'."\x1f".FiqhFixture::STUB_INSTALL,
    ));
});
