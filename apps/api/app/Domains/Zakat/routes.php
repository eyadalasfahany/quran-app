<?php

declare(strict_types=1);

use App\Domains\Zakat\Http\Controllers\ZakatPricesController;
use Illuminate\Support\Facades\Route;

Route::get('zakat/prices', ZakatPricesController::class)
    ->middleware(['throttle:content', 'cache.headers:public;max_age=300;etag'])
    ->name('zakat.prices');
