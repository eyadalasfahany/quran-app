<?php

declare(strict_types=1);

namespace App\Integrations\MetalPrices;

use Illuminate\Support\ServiceProvider;

final class MetalPricesServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(MetalPricesConfig::class, fn (): MetalPricesConfig => MetalPricesConfig::fromConfig());

        $this->app->singleton(MetalPricesClient::class, fn (): MetalPricesClient => new MetalPricesClient(
            $this->app->make(MetalPricesConfig::class),
        ));
    }
}
