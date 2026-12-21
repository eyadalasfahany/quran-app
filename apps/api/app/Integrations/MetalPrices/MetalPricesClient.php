<?php

declare(strict_types=1);

namespace App\Integrations\MetalPrices;

use Carbon\CarbonImmutable;
use Carbon\Exceptions\InvalidFormatException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;

/**
 * One call: GET /latest in USD per gram. The provider's currencies.<CODE> is USD per one unit of
 * that currency, so usdRates holds the inverse (units per USD).
 */
final class MetalPricesClient
{
    public function __construct(private readonly MetalPricesConfig $config) {}

    public function latest(): MetalPriceQuote
    {
        if (! $this->config->isAvailable()) {
            throw new MetalPricesException('Metal prices are not configured.');
        }

        try {
            $response = Http::acceptJson()
                ->timeout($this->config->timeoutSeconds)
                ->connectTimeout($this->config->timeoutSeconds)
                ->get($this->config->baseUrl.'/latest', [
                    'api_key' => $this->config->key,
                    'currency' => 'USD',
                    'unit' => 'g',
                ]);
        } catch (ConnectionException) {
            // The previous exception is dropped on purpose: it can echo the request URL, which carries the key.
            throw new MetalPricesException('Metal prices could not be reached.');
        }

        return $this->map($response);
    }

    private function map(Response $response): MetalPriceQuote
    {
        if (! $response->successful()) {
            throw new MetalPricesException('Metal prices request failed.');
        }

        $body = $response->json();

        if (! is_array($body)) {
            throw new MetalPricesException('Metal prices returned a response that is not a JSON object.');
        }

        if (($body['status'] ?? null) !== 'success') {
            throw new MetalPricesException('Metal prices returned an unsuccessful response.');
        }

        $gold = $this->positiveFloat($body, 'metals', 'gold');
        $silver = $this->positiveFloat($body, 'metals', 'silver');
        $quotedAt = $this->quotedAt($body);

        $usdRates = ['USD' => 1.0];

        foreach ($this->currencies($body) as $code => $usdPerUnit) {
            $usdRates[$code] = 1 / $usdPerUnit;
        }

        return new MetalPriceQuote(
            goldUsdPerGram: $gold,
            silverUsdPerGram: $silver,
            usdRates: $usdRates,
            quotedAt: $quotedAt,
        );
    }

    /**
     * @param  array<mixed>  $body
     */
    private function positiveFloat(array $body, string $group, string $metal): float
    {
        $value = $body[$group][$metal] ?? null;

        if (! is_numeric($value) || (float) $value <= 0) {
            throw new MetalPricesException('Metal prices are missing '.$metal.'.');
        }

        return (float) $value;
    }

    /**
     * @param  array<mixed>  $body
     */
    private function quotedAt(array $body): CarbonImmutable
    {
        $timestamp = $body['timestamps']['metal'] ?? null;

        if (! is_string($timestamp)) {
            throw new MetalPricesException('Metal prices are missing the quote time.');
        }

        try {
            return CarbonImmutable::parse($timestamp)->utc();
        } catch (InvalidFormatException) {
            throw new MetalPricesException('Metal prices have an unreadable quote time.');
        }
    }

    /**
     * @param  array<mixed>  $body
     * @return array<string, float> USD per one unit, keyed by ISO code
     */
    private function currencies(array $body): array
    {
        $currencies = $body['currencies'] ?? null;

        if (! is_array($currencies)) {
            throw new MetalPricesException('Metal prices are missing the currencies.');
        }

        $usdPerUnit = [];

        foreach ($currencies as $code => $rate) {
            // One bad currency must not discard the whole quote: skip it.
            if (is_numeric($rate) && (float) $rate > 0) {
                $usdPerUnit[(string) $code] = (float) $rate;
            }
        }

        return $usdPerUnit;
    }
}
