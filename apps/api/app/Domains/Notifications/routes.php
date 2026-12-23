<?php

declare(strict_types=1);

use App\Domains\Notifications\Http\Controllers\DeletePushSubscriptionController;
use App\Domains\Notifications\Http\Controllers\StorePushSubscriptionController;
use Illuminate\Support\Facades\Route;

Route::put('push-subscription', StorePushSubscriptionController::class)
    ->middleware(['no-store', 'throttle:push-subscription'])
    ->name('push-subscription.store');

Route::delete('push-subscription', DeletePushSubscriptionController::class)
    ->middleware(['no-store', 'throttle:push-subscription'])
    ->name('push-subscription.destroy');
