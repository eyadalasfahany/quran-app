<?php

declare(strict_types=1);

use App\Domains\Fiqh\Http\Controllers\ShowFiqhQuestionController;
use App\Domains\Fiqh\Http\Controllers\StartFiqhQuestionController;
use Illuminate\Support\Facades\Route;

// Always registered; EnsureFiqhAgentEnabled answers 404 unless the preview is on (ADR 0106). Polling is not throttled
// by fiqh-dev, which limits questions only.
Route::prefix('dev/fiqh/questions')
    ->middleware(['no-store', 'fiqh-agent-enabled'])
    ->group(function (): void {
        Route::post('/', StartFiqhQuestionController::class)
            ->middleware('throttle:fiqh-dev')
            ->name('dev.fiqh.questions.store');

        Route::get('{id}', ShowFiqhQuestionController::class)
            ->name('dev.fiqh.questions.show');
    });
