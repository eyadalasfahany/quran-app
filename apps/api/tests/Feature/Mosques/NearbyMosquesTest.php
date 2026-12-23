<?php

declare(strict_types=1);

use App\Domains\Mosques\Models\Mosque;
use App\Domains\Mosques\Services\MosqueExtractReader;
use App\Domains\Mosques\Services\MosqueImporter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    Cache::flush();
    $this->withHeaders(['Accept' => 'application/json']);
    (new MosqueImporter(new MosqueExtractReader))
        ->import(base_path('tests/Fixtures/mosques/nearby.json'));
});

it('prefers the arabic name and drops a mosque outside the radius', function (): void {
    $response = $this->getJson('/api/v1/mosques?lat=30.0585&lng=31.492');

    $response->assertOk()
        ->assertJsonPath('available', true)
        ->assertJsonPath('attribution', '© OpenStreetMap contributors · © Wikidata contributors')
        ->assertJsonPath('mosques.0.id', '1')
        ->assertJsonPath('mosques.0.name', 'مسجد بلال بن رباح')
        ->assertJsonPath('mosques.1.name', 'Al Hedaya')
        ->assertJsonPath('mosques.2.name', null)
        ->assertJsonCount(3, 'mosques');

    expect($response->json('mosques.0.distance_m'))->toBeLessThan($response->json('mosques.1.distance_m'));
});

it('rejects a coordinate that is not on earth', function (): void {
    $this->getJson('/api/v1/mosques?lat=99&lng=31.492')->assertStatus(422);
});

it('serves the cached list after the rows are gone', function (): void {
    $this->getJson('/api/v1/mosques?lat=30.0585&lng=31.492')->assertJsonPath('mosques.0.id', '1');

    Mosque::query()->delete();

    $this->getJson('/api/v1/mosques?lat=30.0585&lng=31.492')->assertJsonPath('mosques.0.id', '1');
});

it('measures the distance for each reader who shares a cached cell', function (): void {
    $first = $this->getJson('/api/v1/mosques?lat=30.0585&lng=31.492')->json('mosques.0.distance_m');

    Mosque::query()->delete();

    $second = $this->getJson('/api/v1/mosques?lat=30.0589&lng=31.4923')->assertJsonPath('mosques.0.id', '1')->json('mosques.0.distance_m');
    expect($second)->not->toBe($first);
});

it('caches plain rows, because the cache store does not rebuild objects', function (): void {
    config(['cache.stores.array.serialize' => true]);
    Cache::purge('array');
    (new MosqueImporter(new MosqueExtractReader))->import(base_path('tests/Fixtures/mosques/nearby.json'));

    $this->getJson('/api/v1/mosques?lat=30.0585&lng=31.492')->assertJsonPath('mosques.0.id', '1');
    Mosque::query()->delete();
    $this->getJson('/api/v1/mosques?lat=30.0585&lng=31.492')->assertJsonPath('mosques.0.id', '1');
});

it('says the list is off when the table is empty', function (): void {
    Mosque::query()->delete();
    Cache::flush();

    $this->getJson('/api/v1/mosques?lat=30.0585&lng=31.492')
        ->assertOk()
        ->assertJsonPath('available', false)
        ->assertJsonPath('mosques', []);
});
