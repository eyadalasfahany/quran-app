<?php

declare(strict_types=1);

use App\Domains\Notifications\Jobs\CheckBroadcastReceiptsJob;
use App\Domains\Notifications\Models\Broadcast;
use App\Domains\Notifications\Models\PushSubscription;
use App\Domains\Notifications\Services\BroadcastDeliveryService;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\Support\ExpoFake;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    Cache::flush();
    CarbonImmutable::setTestNow('2026-12-22 10:00:00');

    // Three accepted at send time; the receipts settle them.
    $this->broadcast = Broadcast::factory()->sending()->create(['accepted' => 3]);
    $this->gone = PushSubscription::factory()->create();
    $this->failing = PushSubscription::factory()->create();
    $this->fine = PushSubscription::factory()->create();
    $this->tickets = [
        'ticket-gone' => $this->gone->id,
        'ticket-failing' => $this->failing->id,
        'ticket-fine' => $this->fine->id,
    ];
});

afterEach(function (): void {
    CarbonImmutable::setTestNow();
});

it('removes a phone whose receipt says it is gone and turns the other errors into failures', function (): void {
    Http::fake([ExpoFake::RECEIPTS_URL => Http::response(['data' => [
        'ticket-gone' => ExpoFake::ticketError('DeviceNotRegistered'),
        'ticket-failing' => ExpoFake::ticketError('MessageRateExceeded'),
        'ticket-fine' => ['status' => 'ok'],
    ]])]);

    app(BroadcastDeliveryService::class)->checkReceipts($this->broadcast->id, $this->tickets, CarbonImmutable::now());

    expect(PushSubscription::query()->whereKey($this->gone->id)->exists())->toBeFalse()
        ->and(PushSubscription::query()->whereKey($this->fine->id)->exists())->toBeTrue();

    $broadcast = $this->broadcast->refresh();

    expect([$broadcast->accepted, $broadcast->failed, $broadcast->removed])->toBe([1, 1, 1]);
});

it('keeps a phone that registered again after the send and counts it as failed', function (): void {
    $this->gone->update(['last_seen_at' => CarbonImmutable::now()->addMinute()]);
    Http::fake([ExpoFake::RECEIPTS_URL => Http::response(['data' => [
        'ticket-gone' => ExpoFake::ticketError('DeviceNotRegistered'),
    ]])]);

    app(BroadcastDeliveryService::class)->checkReceipts($this->broadcast->id, $this->tickets, CarbonImmutable::now());

    expect(PushSubscription::query()->whereKey($this->gone->id)->exists())->toBeTrue();

    $broadcast = $this->broadcast->refresh();

    expect([$broadcast->accepted, $broadcast->failed, $broadcast->removed])->toBe([2, 1, 0]);
});

it('does not count a retried receipts job twice', function (): void {
    Http::fake([ExpoFake::RECEIPTS_URL => Http::response(['data' => [
        'ticket-failing' => ExpoFake::ticketError('MessageRateExceeded'),
    ]])]);
    $delivery = app(BroadcastDeliveryService::class);

    $delivery->checkReceipts($this->broadcast->id, $this->tickets, CarbonImmutable::now());
    $delivery->checkReceipts($this->broadcast->id, $this->tickets, CarbonImmutable::now());

    Http::assertSentCount(1);
    $broadcast = $this->broadcast->refresh();

    expect([$broadcast->accepted, $broadcast->failed, $broadcast->removed])->toBe([2, 1, 0]);
});

it('leaves a receipt that is not ready as accepted', function (): void {
    Http::fake([ExpoFake::RECEIPTS_URL => Http::response(['data' => []])]);

    app(BroadcastDeliveryService::class)->checkReceipts($this->broadcast->id, $this->tickets, CarbonImmutable::now());

    $broadcast = $this->broadcast->refresh();

    expect([$broadcast->accepted, $broadcast->failed, $broadcast->removed])->toBe([3, 0, 0]);
});

it('releases the receipts job to retry when Expo cannot answer, and then counts once', function (): void {
    Http::fake([ExpoFake::RECEIPTS_URL => Http::sequence()
        ->push(['errors' => []], 500)
        ->push(['data' => ['ticket-failing' => ExpoFake::ticketError('MessageRateExceeded')]]),
    ]);
    $job = (new CheckBroadcastReceiptsJob($this->broadcast->id, $this->tickets, CarbonImmutable::now()))->withFakeQueueInteractions();

    $job->handle(app(BroadcastDeliveryService::class));
    $job->assertReleased(delay: 60);

    $job->handle(app(BroadcastDeliveryService::class));
    $job->handle(app(BroadcastDeliveryService::class));

    Http::assertSent(fn (Request $request): bool => $request->url() === ExpoFake::RECEIPTS_URL);
    expect(collect(Http::recorded(fn (Request $request): bool => $request->url() === ExpoFake::RECEIPTS_URL))->count())->toBe(2);
    expect($this->broadcast->refresh()->failed)->toBe(1);
});
