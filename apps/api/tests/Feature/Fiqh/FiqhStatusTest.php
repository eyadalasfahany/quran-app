<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Http;
use Tests\Support\FiqhFixture;

beforeEach(function (): void {
    config(['fiqh.enabled' => true, 'fiqh.url' => FiqhFixture::BASE_URL, 'fiqh.key' => FiqhFixture::KEY]);
});

it('returns enabled true when flag on and URL set', function (): void {
    $this->getJson('/api/v1/fiqh/status')
        ->assertOk()
        ->assertExactJson(['enabled' => true])
        ->assertHeader('Cache-Control', 'max-age=300, public')
        ->assertHeader('ETag');
});

it('returns enabled false when flag is off', function (): void {
    config(['fiqh.enabled' => false]);

    $this->getJson('/api/v1/fiqh/status')
        ->assertOk()
        ->assertExactJson(['enabled' => false])
        ->assertHeader('Cache-Control', 'max-age=300, public');
});

it('returns enabled false when URL is empty', function (): void {
    config(['fiqh.url' => '']);

    $this->getJson('/api/v1/fiqh/status')
        ->assertOk()
        ->assertExactJson(['enabled' => false]);
});

it('never calls the Python service', function (): void {
    Http::fake();

    $this->getJson('/api/v1/fiqh/status');

    Http::assertNothingSent();
});
