<?php

declare(strict_types=1);

use App\Domains\Mosques\Http\Controllers\NearbyMosquesController;
use Illuminate\Support\Facades\Route;

Route::get('mosques', NearbyMosquesController::class)
    ->middleware('throttle:content')
    ->name('mosques.nearby');
