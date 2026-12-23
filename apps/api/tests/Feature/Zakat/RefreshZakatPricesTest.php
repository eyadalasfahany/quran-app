<?php

declare(strict_types=1);

use App\Domains\Zakat\Models\ZakatPriceSnapshot;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

uses(RefreshDatabase::class);

const ZAKAT_TEST_METALS_KEY = 'test-metals-key-value';
const ZAKAT_TEST_LATEST_URL = 'https://metals.test/v1/latest*';

/**
 * @return array<string, mixed>
 */
function zakatProviderFixture(): array
{
    /** @var array<string, mixed> */
    return json_decode(
        (string) file_get_contents(base_path('tests/Fixtures/zakat/provider-latest.json')),
        true,
        flags: JSON_THROW_ON_ERROR,
    );
}

beforeEach(function (): void {
    Http::preventStrayRequests();

    config()->set('services.metal_prices.base_url', 'https://metals.test/v1');
    config()->set('services.metal_prices.key', ZAKAT_TEST_METALS_KEY);
    config()->set('services.metal_prices.timeout_seconds', 5);
});

it('stores one snapshot from the provider quote', function (): void {
    Http::fake([ZAKAT_TEST_LATEST_URL => Http::response(zakatProviderFixture())]);

    $this->artisan('zakat:refresh-prices')->assertExitCode(0);

    $snapshot = ZakatPriceSnapshot::query()->sole();

    expect($snapshot->gold_usd_per_gram)->toBe(117.2682)
        ->and($snapshot->silver_usd_per_gram)->toBe(1.3746)
        ->and(round($snapshot->usd_rates['EGP'], 2))->toBe(53.95)
        ->and($snapshot->fetched_at)->not->toBeNull();
});

it('keeps only the listed currencies in the stored rates', function (): void {
    $fixture = zakatProviderFixture();
    $fixture['currencies']['JPY'] = 0.0066;
    $fixture['currencies']['XYZ'] = 0.5;

    Http::fake([ZAKAT_TEST_LATEST_URL => Http::response($fixture)]);

    $this->artisan('zakat:refresh-prices')->assertExitCode(0);

    $rates = ZakatPriceSnapshot::query()->sole()->usd_rates;

    expect(array_keys($rates))->toEqualCanonicalizing(['EGP', 'SAR', 'KWD', 'EUR', 'USD'])
        ->and($rates)->not->toHaveKey('JPY')
        ->and($rates)->not->toHaveKey('XYZ');
});

it('keeps the previous snapshot and exits 0 when the provider fails', function (): void {
    Http::fake([ZAKAT_TEST_LATEST_URL => Http::sequence()
        ->push(zakatProviderFixture())
        ->push('server error '.ZAKAT_TEST_METALS_KEY, 500)]);
    Log::spy();

    $this->artisan('zakat:refresh-prices')->assertExitCode(0);

    $this->artisan('zakat:refresh-prices')->assertExitCode(0);

    expect(ZakatPriceSnapshot::query()->count())->toBe(1)
        ->and(ZakatPriceSnapshot::query()->sole()->gold_usd_per_gram)->toBe(117.2682);

    Log::shouldHaveReceived('warning')
        ->withArgs(fn (string $message): bool => ! str_contains($message, ZAKAT_TEST_METALS_KEY)
            && ! str_contains($message, 'metals.test'))
        ->once();
});

it('keeps a 40-day-old snapshot when the provider fails', function (): void {
    ZakatPriceSnapshot::query()->create([
        'gold_usd_per_gram' => 100,
        'silver_usd_per_gram' => 1,
        'usd_rates' => ['USD' => 1.0],
        'fetched_at' => CarbonImmutable::now()->subDays(40),
    ]);

    Http::fake([ZAKAT_TEST_LATEST_URL => Http::response('server error', 500)]);

    $this->artisan('zakat:refresh-prices')->assertExitCode(0);

    expect(ZakatPriceSnapshot::query()->count())->toBe(1);
});

it('prunes snapshots older than 30 days and keeps newer ones', function (): void {
    ZakatPriceSnapshot::query()->create([
        'gold_usd_per_gram' => 100,
        'silver_usd_per_gram' => 1,
        'usd_rates' => ['USD' => 1.0],
        'fetched_at' => CarbonImmutable::now()->subDays(31),
    ]);
    ZakatPriceSnapshot::query()->create([
        'gold_usd_per_gram' => 101,
        'silver_usd_per_gram' => 1,
        'usd_rates' => ['USD' => 1.0],
        'fetched_at' => CarbonImmutable::now()->subDays(29),
    ]);

    Http::fake([ZAKAT_TEST_LATEST_URL => Http::response(zakatProviderFixture())]);

    $this->artisan('zakat:refresh-prices')->assertExitCode(0);

    expect(ZakatPriceSnapshot::query()->pluck('gold_usd_per_gram')->map(fn (mixed $gold): float => (float) $gold)->sort()->values()->all())
        ->toBe([101.0, 117.2682]);
});
