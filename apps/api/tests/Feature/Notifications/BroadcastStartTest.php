<?php

declare(strict_types=1);

use App\Domains\Notifications\Enums\BroadcastStatus;
use App\Domains\Notifications\Jobs\SendBroadcastJob;
use App\Domains\Notifications\Models\Broadcast;
use App\Domains\Notifications\Models\PushSubscription;
use App\Domains\Notifications\Services\BroadcastService;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    CarbonImmutable::setTestNow('2026-12-22 10:00:00');
});

afterEach(function (): void {
    CarbonImmutable::setTestNow();
});

it('moves a draft to sending once, records its recipients and dispatches the job', function (): void {
    Queue::fake();
    PushSubscription::factory()->count(3)->create();
    $broadcast = Broadcast::factory()->create();

    expect(app(BroadcastService::class)->start($broadcast))->toBeTrue();

    $broadcast->refresh();

    expect($broadcast->status)->toBe(BroadcastStatus::Sending)
        ->and($broadcast->recipients)->toBe(3);

    Queue::assertPushed(SendBroadcastJob::class, fn (SendBroadcastJob $job): bool => $job->broadcastId === $broadcast->id
        && $job->maxSubscriptionId === PushSubscription::query()->max('id'));
});

it('does nothing on a second click', function (): void {
    Queue::fake();
    PushSubscription::factory()->count(2)->create();
    $broadcast = Broadcast::factory()->create();
    $service = app(BroadcastService::class);

    expect($service->start($broadcast))->toBeTrue()
        ->and($service->start($broadcast))->toBeFalse();

    Queue::assertPushed(SendBroadcastJob::class, 1);
    expect($broadcast->refresh()->recipients)->toBe(2);
});

it('fixes the phones at start, so a phone that joins later is not counted', function (): void {
    Queue::fake();
    PushSubscription::factory()->count(2)->create();
    $broadcast = Broadcast::factory()->create();

    app(BroadcastService::class)->start($broadcast);
    $late = PushSubscription::factory()->create();

    expect($broadcast->refresh()->recipients)->toBe(2);
    Queue::assertPushed(SendBroadcastJob::class, fn (SendBroadcastJob $job): bool => $job->maxSubscriptionId < $late->id);
});

it('starts with zero recipients and still dispatches the job, which then finishes it', function (): void {
    Queue::fake();
    $broadcast = Broadcast::factory()->create();

    expect(app(BroadcastService::class)->start($broadcast))->toBeTrue();

    expect($broadcast->refresh()->recipients)->toBe(0);
    Queue::assertPushed(SendBroadcastJob::class);
});

it('refuses to start, change or resend a message that has been sent', function (): void {
    Queue::fake();
    $broadcast = Broadcast::factory()->sent()->create(['title_en' => 'FIXTURE sent title']);
    $service = app(BroadcastService::class);

    expect($service->start($broadcast))->toBeFalse()
        ->and($service->updateDraft($broadcast->id, ['title_en' => 'FIXTURE changed']))->toBeFalse();

    Queue::assertNothingPushed();
    expect($broadcast->refresh()->title_en)->toBe('FIXTURE sent title');
});
