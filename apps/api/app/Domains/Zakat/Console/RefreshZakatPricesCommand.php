<?php

declare(strict_types=1);

namespace App\Domains\Zakat\Console;

use App\Domains\Zakat\Services\ZakatPriceSnapshots;
use App\Integrations\MetalPrices\MetalPricesClient;
use App\Integrations\MetalPrices\MetalPricesException;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

/** Stores one price snapshot every 8 hours. A failed fetch keeps the previous rows. */
final class RefreshZakatPricesCommand extends Command
{
    /** @var string */
    protected $signature = 'zakat:refresh-prices';

    /** @var string */
    protected $description = 'Fetch gold, silver and currency rates and store one snapshot. A failure keeps the previous snapshots.';

    public function handle(MetalPricesClient $client, ZakatPriceSnapshots $snapshots): int
    {
        try {
            $quote = $client->latest();
        } catch (MetalPricesException $exception) {
            // The exception message never carries the URL or the key (see MetalPricesException).
            Log::warning('Zakat price refresh skipped: '.$exception->getMessage());

            return self::SUCCESS;
        }

        $now = CarbonImmutable::now();
        $snapshots->record($quote, $now);
        $snapshots->pruneBefore($now->subDays(30));

        $this->info('Stored one zakat price snapshot.');

        return self::SUCCESS;
    }
}
