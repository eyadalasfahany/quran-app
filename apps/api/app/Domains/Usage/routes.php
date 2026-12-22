<?php

declare(strict_types=1);

use App\Domains\Usage\Http\Controllers\StoreUsageDailyReportController;
use Illuminate\Support\Facades\Route;

Route::post('usage/daily-reports', StoreUsageDailyReportController::class)
    ->middleware(['no-store', 'throttle:usage-reports'])
    ->name('usage.daily-reports.store');
