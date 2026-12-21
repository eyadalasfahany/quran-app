<?php

declare(strict_types=1);

namespace App\Domains\Zakat\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * One metal and currency quote. Rates are units of each currency per 1 USD.
 *
 * @property float $gold_usd_per_gram
 * @property float $silver_usd_per_gram
 * @property array<string, float> $usd_rates
 */
final class ZakatPriceSnapshot extends Model
{
    /** The only currencies stored and served (the app falls back to USD for any other). */
    public const CURRENCIES = ['EGP', 'SAR', 'AED', 'KWD', 'QAR', 'BHD', 'OMR', 'JOD', 'USD', 'EUR', 'GBP', 'TRY', 'MYR', 'IDR', 'PKR'];

    protected $table = 'zakat_price_snapshots';

    protected $fillable = ['gold_usd_per_gram', 'silver_usd_per_gram', 'usd_rates', 'fetched_at'];

    protected $casts = [
        'gold_usd_per_gram' => 'float',
        'silver_usd_per_gram' => 'float',
        'usd_rates' => 'array',
        'fetched_at' => 'immutable_datetime',
    ];
}
