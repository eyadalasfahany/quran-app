<?php

declare(strict_types=1);

namespace App\Integrations\MetalPrices;

final readonly class MetalPricesConfig
{
    public function __construct(
        public string $baseUrl,
        #[\SensitiveParameter]
        public string $key,
        public int $timeoutSeconds,
    ) {}

    public static function fromConfig(): self
    {
        return new self(
            baseUrl: rtrim((string) config('services.metal_prices.base_url'), '/'),
            key: (string) config('services.metal_prices.key'),
            timeoutSeconds: max(1, (int) config('services.metal_prices.timeout_seconds')),
        );
    }

    public function isAvailable(): bool
    {
        return $this->baseUrl !== '' && $this->key !== '';
    }
}
