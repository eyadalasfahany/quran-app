<?php

declare(strict_types=1);

use App\Domains\Fiqh\Models\FiqhAttestKey;
use App\Domains\Fiqh\Services\AppAttestVerifier;
use Carbon\CarbonImmutable;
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
 * A fresh challenge from the endpoint, as the app would ask for it.
 */
function fiqhAttestIssueChallenge(): string
{
    return test()->postJson('/api/v1/fiqh/attestation/challenges')->assertCreated()->json('challenge');
}

it('issues a 43-character base64url challenge with 201 and no-store', function (): void {
    $this->postJson('/api/v1/fiqh/attestation/challenges')
        ->assertStatus(201)
        ->assertHeader('Cache-Control', 'no-store, private');

    expect(fiqhAttestIssueChallenge())->toMatch('/\A[A-Za-z0-9_-]{43}\z/');
});

it('registers a key on a valid attestation and stores it with counter 0', function (): void {
    $registration = FiqhAttestationFixture::registration(fiqhAttestIssueChallenge());

    $this->postJson('/api/v1/fiqh/attestation/keys', $registration['body'])->assertNoContent();

    $key = FiqhAttestKey::query()->where('key_id', $registration['body']['key_id'])->sole();

    expect($key->counter)->toBe(0)
        ->and($key->public_key)->toStartWith('-----BEGIN PUBLIC KEY-----');
});

it('ships the pinned Apple App Attestation root with its SHA-256 fingerprint', function (): void {
    $pem = (string) file_get_contents(resource_path('certificates/apple-app-attestation-root-ca.pem'));

    expect(openssl_x509_fingerprint($pem, 'sha256'))
        ->toBe('1cb9823ba28ba6ad2d33a006941de2ae4f513ef1d4e831b9f7e0fa7b6242c932');
});

it('refuses an attestation that fails an Apple check, with the same 403 and no key stored', function (array $options): void {
    $registration = FiqhAttestationFixture::registration(fiqhAttestIssueChallenge(), $options);

    $this->postJson('/api/v1/fiqh/attestation/keys', $registration['body'])
        ->assertForbidden()
        ->assertJsonPath('code', 'fiqh_device_untrusted')
        ->assertHeader('Content-Type', 'application/problem+json');

    expect(FiqhAttestKey::query()->count())->toBe(0);
})->with([
    'chain from another CA' => [['chain' => 'other']],
    'intermediate that is not a CA' => [['intermediateCa' => false]],
    'wrong nonce' => [['nonceChallenge' => 'a-different-challenge-string-0000000000']],
    'key id that does not match the key' => [['keyId' => base64_encode(str_repeat("\x01", 32))]],
    'wrong app id' => [['teamId' => 'OTHERTEAM1']],
    'non-zero counter' => [['counter' => 1]],
    'development aaguid in production' => [['aaguid' => 'development']],
    'validation category 3 in production' => [['category' => 3]],
    'truncated authData' => [['authDataLength' => 60]],
    'trailing CBOR bytes' => [['trailing' => true]],
    'wrong format' => [['fmt' => 'packed']],
    'x5c with one certificate' => [['x5cCount' => 1]],
    'x5c with three certificates' => [['x5cCount' => 3]],
    'x5c entry that is text, not bytes' => [['x5cText' => true]],
    'credential id other than the key id' => [['credentialId' => str_repeat("\x02", 32)]],
    'credential id of 31 bytes' => [['credentialLength' => 31]],
    'validation category 3 as bytes in production' => [['category' => pack('N', 3)]],
    'validation category as two bytes in production' => [['category' => pack('n', 4)]],
]);

it('accepts the TestFlight and App Store validation categories in production', function (int|string $category): void {
    $this->postJson('/api/v1/fiqh/attestation/keys', FiqhAttestationFixture::registration(
        fiqhAttestIssueChallenge(),
        ['category' => $category],
    )['body'])->assertNoContent();
})->with([
    'TestFlight, integer' => [2],
    'App Store, integer' => [4],
    'TestFlight, big-endian bytes' => [pack('N', 2)],
    'App Store, big-endian bytes' => [pack('N', 4)],
    'TestFlight, little-endian bytes' => [pack('V', 2)],
    'App Store, little-endian bytes' => [pack('V', 4)],
]);

it('accepts a development key when the environment is development', function (): void {
    config(['fiqh.attestation.apple_environment' => 'development']);

    $this->postJson('/api/v1/fiqh/attestation/keys', FiqhAttestationFixture::registration(
        fiqhAttestIssueChallenge(),
        ['aaguid' => 'development'],
    )['body'])->assertNoContent();
});

it('refuses a leaf certificate outside its validity dates', function (): void {
    $this->app->bind(AppAttestVerifier::class, fn (): AppAttestVerifier => new AppAttestVerifier(
        rootCaPath: FiqhAttestationFixture::rootPath(),
        teamId: FiqhAttestationFixture::TEAM_ID,
        bundleId: FiqhAttestationFixture::BUNDLE_ID,
        environment: 'production',
        now: static fn (): CarbonImmutable => CarbonImmutable::now()->addDays(30),
    ));

    $this->postJson('/api/v1/fiqh/attestation/keys', FiqhAttestationFixture::registration(fiqhAttestIssueChallenge())['body'])
        ->assertForbidden()
        ->assertJsonPath('code', 'fiqh_device_untrusted');

    expect(FiqhAttestKey::query()->count())->toBe(0);
});

it('refuses every attestation when the pinned root cannot be read', function (): void {
    config(['fiqh.attestation.apple_root_ca' => '/nonexistent/apple-root.pem']);

    $this->postJson('/api/v1/fiqh/attestation/keys', FiqhAttestationFixture::registration(fiqhAttestIssueChallenge())['body'])
        ->assertForbidden()
        ->assertJsonPath('code', 'fiqh_device_untrusted');
});

it('refuses every attestation when the team id is empty', function (): void {
    config(['fiqh.attestation.apple_team_id' => '']);

    $this->postJson('/api/v1/fiqh/attestation/keys', FiqhAttestationFixture::registration(fiqhAttestIssueChallenge())['body'])
        ->assertForbidden()
        ->assertJsonPath('code', 'fiqh_device_untrusted');
});

it('refuses a challenge that was already used', function (): void {
    $challenge = fiqhAttestIssueChallenge();

    $this->postJson('/api/v1/fiqh/attestation/keys', FiqhAttestationFixture::registration($challenge)['body'])
        ->assertNoContent();

    $this->postJson('/api/v1/fiqh/attestation/keys', FiqhAttestationFixture::registration($challenge)['body'])
        ->assertForbidden()
        ->assertJsonPath('code', 'fiqh_device_untrusted');

    expect(FiqhAttestKey::query()->count())->toBe(1);
});

it('refuses a challenge that was never issued', function (): void {
    $this->postJson('/api/v1/fiqh/attestation/keys', FiqhAttestationFixture::registration(str_repeat('A', 43))['body'])
        ->assertForbidden()
        ->assertJsonPath('code', 'fiqh_device_untrusted');
});

it('refuses a challenge that is older than five minutes', function (): void {
    $challenge = fiqhAttestIssueChallenge();

    $this->travel(6)->minutes();

    $this->postJson('/api/v1/fiqh/attestation/keys', FiqhAttestationFixture::registration($challenge)['body'])
        ->assertForbidden()
        ->assertJsonPath('code', 'fiqh_device_untrusted');
});

it('refuses a second registration of a stored key and never overwrites it', function (): void {
    $first = FiqhAttestationFixture::registration(fiqhAttestIssueChallenge());
    $this->postJson('/api/v1/fiqh/attestation/keys', $first['body'])->assertNoContent();

    $stored = FiqhAttestKey::query()->where('key_id', $first['body']['key_id'])->sole();
    $storedKey = $stored->public_key;

    $again = FiqhAttestationFixture::registration(fiqhAttestIssueChallenge(), ['leafKey' => $first['key']]);

    $this->postJson('/api/v1/fiqh/attestation/keys', $again['body'])
        ->assertForbidden()
        ->assertJsonPath('code', 'fiqh_device_untrusted');

    $after = FiqhAttestKey::query()->where('key_id', $first['body']['key_id'])->sole();

    expect(FiqhAttestKey::query()->count())->toBe(1)
        ->and($after->public_key)->toBe($storedKey)
        ->and($after->counter)->toBe(0);
});

it('answers 422 for a malformed key id, attestation or challenge', function (string $field, mixed $value): void {
    $body = FiqhAttestationFixture::registration(fiqhAttestIssueChallenge())['body'];
    $body[$field] = $value;

    $this->postJson('/api/v1/fiqh/attestation/keys', $body)
        ->assertUnprocessable()
        ->assertJsonPath('code', 'validation_failed')
        ->assertJsonStructure(['errors' => [$field]]);

    expect(FiqhAttestKey::query()->count())->toBe(0);
})->with([
    'key id of 31 bytes' => ['key_id', base64_encode(str_repeat("\x01", 31))],
    'key id not in canonical base64' => ['key_id', substr(base64_encode(str_repeat("\x01", 32)), 0, 43).'x'],
    'attestation that is not base64' => ['attestation', '!!!not base64!!!'],
    'attestation over 32768 characters' => ['attestation', str_repeat('A', 32769)],
    'challenge of 42 characters' => ['challenge', str_repeat('A', 42)],
    'challenge with padding' => ['challenge', str_repeat('A', 42).'='],
]);

it('answers 429 fiqh_agent_busy after ten attestation requests from one address in a minute', function (): void {
    foreach (range(1, 10) as $attempt) {
        $this->postJson('/api/v1/fiqh/attestation/challenges')->assertCreated();
    }

    $this->postJson('/api/v1/fiqh/attestation/challenges')
        ->assertStatus(429)
        ->assertHeader('Retry-After')
        ->assertJsonPath('code', 'fiqh_agent_busy')
        ->assertHeader('Content-Type', 'application/problem+json');
});

it('answers 404 for the attestation endpoints when the assistant is off', function (): void {
    config(['fiqh.enabled' => false]);

    $this->postJson('/api/v1/fiqh/attestation/challenges')->assertNotFound();
    $this->postJson('/api/v1/fiqh/attestation/keys', [])->assertNotFound();
});
