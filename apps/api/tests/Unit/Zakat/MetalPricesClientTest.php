<?php

declare(strict_types=1);

use App\Integrations\MetalPrices\MetalPriceQuote;
use App\Integrations\MetalPrices\MetalPricesClient;
use App\Integrations\MetalPrices\MetalPricesException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

uses(TestCase::class);

const METAL_PRICES_TEST_KEY = 'test-metals-key-value';
const METAL_PRICES_LATEST_URL = 'https://metals.test/v1/latest*';

/**
 * @return array<string, mixed>
 */
function metalPricesFixture(): array
{
    /** @var array<string, mixed> */
    return json_decode(
        (string) file_get_contents(__DIR__.'/../../Fixtures/zakat/provider-latest.json'),
        true,
        flags: JSON_THROW_ON_ERROR,
    );
}

beforeEach(function (): void {
    Http::preventStrayRequests();

    config()->set('services.metal_prices.base_url', 'https://metals.test/v1');
    config()->set('services.metal_prices.key', METAL_PRICES_TEST_KEY);
    config()->set('services.metal_prices.timeout_seconds', 5);
});

it('maps the provider fixture to per-gram metal prices and units per USD', function (): void {
    Http::fake([METAL_PRICES_LATEST_URL => Http::response(metalPricesFixture())]);

    $quote = app(MetalPricesClient::class)->latest();

    expect($quote)->toBeInstanceOf(MetalPriceQuote::class)
        ->and(round($quote->goldUsdPerGram, 4))->toBe(117.2682)
        ->and(round($quote->silverUsdPerGram, 4))->toBe(1.3746)
        ->and(round($quote->usdRates['EGP'], 2))->toBe(53.95)
        ->and(round($quote->usdRates['SAR'], 4))->toBe(3.75)
        ->and(round($quote->usdRates['KWD'], 4))->toBe(round(1 / 3.2573, 4))
        ->and($quote->usdRates['USD'])->toBe(1.0)
        ->and($quote->quotedAt->toIso8601String())->toBe('2026-12-21T10:08:04+00:00');
});

it('sends the key, USD currency and gram unit to the latest endpoint', function (): void {
    Http::fake([METAL_PRICES_LATEST_URL => Http::response(metalPricesFixture())]);

    app(MetalPricesClient::class)->latest();

    Http::assertSent(fn (Request $request): bool => $request->method() === 'GET'
        && str_starts_with($request->url(), 'https://metals.test/v1/latest?')
        && $request['api_key'] === METAL_PRICES_TEST_KEY
        && $request['currency'] === 'USD'
        && $request['unit'] === 'g');
});

it('throws on a non-2xx response without the key in the message', function (): void {
    Http::fake([METAL_PRICES_LATEST_URL => Http::response(['error' => 'server'], 500)]);

    $thrown = null;

    try {
        app(MetalPricesClient::class)->latest();
    } catch (MetalPricesException $exception) {
        $thrown = $exception;
    }

    expect($thrown)->toBeInstanceOf(MetalPricesException::class)
        ->and($thrown->getMessage())->not->toContain(METAL_PRICES_TEST_KEY);
});

it('throws when the transport fails and the message does not echo the key', function (): void {
    Http::fake(fn () => throw new ConnectionException('timeout api_key='.METAL_PRICES_TEST_KEY));

    $thrown = null;

    try {
        app(MetalPricesClient::class)->latest();
    } catch (MetalPricesException $exception) {
        $thrown = $exception;
    }

    expect($thrown)->toBeInstanceOf(MetalPricesException::class)
        ->and($thrown->getMessage())->not->toContain(METAL_PRICES_TEST_KEY);
});

it('throws when the provider status is not success', function (): void {
    $body = metalPricesFixture();
    $body['status'] = 'error';

    Http::fake([METAL_PRICES_LATEST_URL => Http::response($body)]);

    app(MetalPricesClient::class)->latest();
})->throws(MetalPricesException::class);

it('throws when gold is missing', function (): void {
    $body = metalPricesFixture();
    unset($body['metals']['gold']);

    Http::fake([METAL_PRICES_LATEST_URL => Http::response($body)]);

    app(MetalPricesClient::class)->latest();
})->throws(MetalPricesException::class);

it('throws when silver is not a positive number', function (): void {
    $body = metalPricesFixture();
    $body['metals']['silver'] = 0;

    Http::fake([METAL_PRICES_LATEST_URL => Http::response($body)]);

    app(MetalPricesClient::class)->latest();
})->throws(MetalPricesException::class);

it('throws without sending a request when the key is not configured', function (): void {
    config()->set('services.metal_prices.key', '');

    Http::fake();

    $thrown = null;

    try {
        app(MetalPricesClient::class)->latest();
    } catch (MetalPricesException $exception) {
        $thrown = $exception;
    }

    expect($thrown)->toBeInstanceOf(MetalPricesException::class)
        ->and($thrown->getMessage())->not->toContain(METAL_PRICES_TEST_KEY);

    Http::assertNothingSent();
});

it('skips an invalid currency rate and keeps the rest of the quote', function (): void {
    $body = metalPricesFixture();
    $body['currencies']['XYZ'] = 0;
    $body['currencies']['BAD'] = 'n/a';

    Http::fake([METAL_PRICES_LATEST_URL => Http::response($body)]);

    $quote = app(MetalPricesClient::class)->latest();

    expect($quote->usdRates)->not->toHaveKey('XYZ')
        ->and($quote->usdRates)->not->toHaveKey('BAD')
        ->and(round($quote->usdRates['EGP'], 2))->toBe(53.95)
        ->and($quote->usdRates['USD'])->toBe(1.0);
});

it('throws on an unreadable quote time without echoing the key', function (): void {
    $body = metalPricesFixture();
    $body['timestamps']['metal'] = 'not-a-date';

    Http::fake([METAL_PRICES_LATEST_URL => Http::response($body)]);

    $thrown = null;

    try {
        app(MetalPricesClient::class)->latest();
    } catch (MetalPricesException $exception) {
        $thrown = $exception;
    }

    expect($thrown)->toBeInstanceOf(MetalPricesException::class)
        ->and($thrown->getMessage())->not->toContain(METAL_PRICES_TEST_KEY);
});

it('throws when a 200 response is not JSON', function (): void {
    Http::fake([METAL_PRICES_LATEST_URL => Http::response('<html>maintenance</html>', 200)]);

    app(MetalPricesClient::class)->latest();
})->throws(MetalPricesException::class);
