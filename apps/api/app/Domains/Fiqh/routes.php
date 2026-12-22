<?php

declare(strict_types=1);

use App\Domains\Fiqh\Http\Controllers\IssueFiqhAttestationChallengeController;
use App\Domains\Fiqh\Http\Controllers\RegisterFiqhAttestKeyController;
use App\Domains\Fiqh\Http\Controllers\ShowFiqhQuestionController;
use App\Domains\Fiqh\Http\Controllers\ShowFiqhSourcesController;
use App\Domains\Fiqh\Http\Controllers\ShowFiqhStatusController;
use App\Domains\Fiqh\Http\Controllers\StartFiqhQuestionController;
use Illuminate\Support\Facades\Route;

// The app reads /fiqh/status to decide whether to show the fiqh tab; a change reaches phones within five minutes (ADR 0107).
Route::get('fiqh/status', ShowFiqhStatusController::class)
    ->middleware(['throttle:content', 'cache.headers:public;max_age=300;etag'])
    ->name('fiqh.status');

// The source sheet's list (ADR 0114). It changes only with the service's index; 404 unless the assistant is on.
Route::get('fiqh/sources', ShowFiqhSourcesController::class)
    ->middleware(['throttle:content', 'fiqh-agent-enabled', 'cache.headers:public;max_age=600;etag'])
    ->name('fiqh.sources');

// Always registered; EnsureFiqhAgentEnabled answers 404 unless the assistant is on (ADR 0107). Polling is not throttled
// by fiqh, which limits questions only.
Route::prefix('fiqh/questions')
    ->middleware(['no-store', 'fiqh-agent-enabled'])
    ->group(function (): void {
        Route::post('/', StartFiqhQuestionController::class)
            ->middleware('throttle:fiqh')
            ->name('fiqh.questions.store');

        Route::get('{id}', ShowFiqhQuestionController::class)
            ->name('fiqh.questions.show');
    });

// Device attestation for iOS (ADR 0133): a one-time challenge and a key registration, limited per address.
Route::prefix('fiqh/attestation')
    ->middleware(['no-store', 'fiqh-agent-enabled', 'throttle:fiqh-attest'])
    ->group(function (): void {
        Route::post('challenges', IssueFiqhAttestationChallengeController::class)
            ->name('fiqh.attestation.challenges');

        Route::post('keys', RegisterFiqhAttestKeyController::class)
            ->name('fiqh.attestation.keys');
    });
