<?php

declare(strict_types=1);

use App\Domains\Announcements\Http\Controllers\CurrentAnnouncementController;
use Illuminate\Support\Facades\Route;

Route::get('announcements/current', CurrentAnnouncementController::class)
    ->middleware(['throttle:content', 'cache.headers:public;max_age=300;etag'])
    ->name('announcements.current');
