<?php

declare(strict_types=1);

use App\Domains\Zakat\Models\ZakatPriceSnapshot;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;

uses(RefreshDatabase::class);

it('answers 204 when no snapshot exists yet', function (): void {
    $this->getJson('/api/v1/zakat/prices')->assertNoContent();
});

it('returns the newest snapshot as exact JSON', function (): void {
    ZakatPriceSnapshot::query()->create([
        'gold_usd_per_gram' => 90,
        'silver_usd_per_gram' => 1,
        'usd_rates' => ['USD' => 1.0],
        'fetched_at' => CarbonImmutable::parse('2026-12-20T08:00:00Z'),
    ]);
    ZakatPriceSnapshot::query()->create([
        'gold_usd_per_gram' => 117.2682,
        'silver_usd_per_gram' => 1.3746,
        'usd_rates' => ['EGP' => 53.95, 'USD' => 1.0],
        'fetched_at' => CarbonImmutable::parse('2026-12-21T08:00:00Z'),
    ]);

    $this->getJson('/api/v1/zakat/prices')
        ->assertOk()
        ->assertExactJson([
            'fetched_at' => '2026-12-21T08:00:00+00:00',
            'gold_usd_per_gram' => 117.2682,
            'silver_usd_per_gram' => 1.3746,
            'usd_rates' => ['EGP' => 53.95, 'USD' => 1.0],
        ]);
});

it('sends a public ETag and max-age cache header on 200', function (): void {
    ZakatPriceSnapshot::query()->create([
        'gold_usd_per_gram' => 117.2682,
        'silver_usd_per_gram' => 1.3746,
        'usd_rates' => ['USD' => 1.0],
        'fetched_at' => CarbonImmutable::parse('2026-12-21T08:00:00Z'),
    ]);

    $response = $this->getJson('/api/v1/zakat/prices')->assertOk();

    $etag = $response->headers->get('ETag');

    expect($etag)->not->toBeNull()
        ->and($response->headers->get('Cache-Control'))->toContain('public')
        ->and($response->headers->get('Cache-Control'))->toContain('max-age=300');

    $this->withHeaders(['If-None-Match' => (string) $etag])
        ->getJson('/api/v1/zakat/prices')
        ->assertStatus(304);
});

it('routes through the content rate limit and the public cache headers', function (): void {
    $middleware = Route::getRoutes()->getByName('v1.zakat.prices')->gatherMiddleware();

    expect($middleware)->toContain('throttle:content')
        ->and(implode(',', $middleware))->toContain('cache.headers:public;max_age=300;etag');
});
