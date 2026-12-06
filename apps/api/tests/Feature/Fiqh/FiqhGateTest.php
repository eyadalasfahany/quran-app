<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Http;
use Tests\Support\FiqhFixture;

const FIQH_GATE_START_URL = FiqhFixture::BASE_URL.'/ask';

beforeEach(function (): void {
    config(['fiqh.enabled' => true, 'fiqh.url' => FiqhFixture::BASE_URL, 'fiqh.key' => FiqhFixture::KEY]);
});

it('answers 404 fiqh_agent_disabled while the flag is off', function (): void {
    Http::fake();
    config(['fiqh.enabled' => false]);

    $this->postJson('/api/v1/fiqh/questions', ['question' => 'سؤال تجريبي'])
        ->assertNotFound()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('code', 'fiqh_agent_disabled')
        ->assertHeader('Content-Type', 'application/problem+json');

    $this->getJson('/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertNotFound()
        ->assertJsonPath('code', 'fiqh_agent_disabled');

    Http::assertNothingSent();
});

it('answers 404 fiqh_agent_disabled when the service URL is empty', function (): void {
    Http::fake();
    config(['fiqh.url' => '']);

    $this->postJson('/api/v1/fiqh/questions', ['question' => 'سؤال تجريبي'])
        ->assertNotFound()
        ->assertJsonPath('code', 'fiqh_agent_disabled');

    Http::assertNothingSent();
});

it('reaches the service in production when the flag and URL are set', function (): void {
    app()->detectEnvironment(fn (): string => 'production');

    Http::fake([FIQH_GATE_START_URL => Http::response(['id' => FiqhFixture::RUN_ID], 202)]);

    config([
        'fiqh.attestation.allow_stub' => true,
        'fiqh.attestation.pepper' => 'test-pepper-not-real',
    ]);

    $this->postJson('/api/v1/fiqh/questions', FiqhFixture::askBody('سؤال تجريبي'))
        ->assertStatus(202)
        ->assertExactJson(['id' => FiqhFixture::RUN_ID, 'status' => 'queued']);

    Http::assertSent(fn ($request): bool => $request->url() === FIQH_GATE_START_URL);
});
