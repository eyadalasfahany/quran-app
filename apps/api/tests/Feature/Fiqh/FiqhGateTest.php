<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Http;
use Tests\Support\FiqhFixture;

beforeEach(function (): void {
    config(['fiqh.enabled' => true, 'fiqh.url' => FiqhFixture::BASE_URL, 'fiqh.key' => FiqhFixture::KEY]);
    Http::fake();
});

it('answers 404 fiqh_agent_disabled while the flag is off', function (): void {
    config(['fiqh.enabled' => false]);

    $this->postJson('/api/v1/dev/fiqh/questions', ['question' => 'سؤال تجريبي'])
        ->assertNotFound()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('code', 'fiqh_agent_disabled')
        ->assertHeader('Content-Type', 'application/problem+json');

    $this->getJson('/api/v1/dev/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertNotFound()
        ->assertJsonPath('code', 'fiqh_agent_disabled');

    Http::assertNothingSent();
});

it('answers 404 fiqh_agent_disabled when the service URL is empty', function (): void {
    config(['fiqh.url' => '']);

    $this->postJson('/api/v1/dev/fiqh/questions', ['question' => 'سؤال تجريبي'])
        ->assertNotFound()
        ->assertJsonPath('code', 'fiqh_agent_disabled');

    Http::assertNothingSent();
});

it('answers 404 fiqh_agent_disabled in production even with the flag on', function (): void {
    app()->detectEnvironment(fn (): string => 'production');

    $this->postJson('/api/v1/dev/fiqh/questions', ['question' => 'سؤال تجريبي'])
        ->assertNotFound()
        ->assertJsonPath('code', 'fiqh_agent_disabled');

    $this->getJson('/api/v1/dev/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertNotFound()
        ->assertJsonPath('code', 'fiqh_agent_disabled');

    Http::assertNothingSent();
});
