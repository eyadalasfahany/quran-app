<?php

declare(strict_types=1);

use App\Domains\Notifications\Enums\BroadcastStatus;
use App\Domains\Notifications\Enums\PushLocale;
use App\Domains\Notifications\Jobs\CheckBroadcastReceiptsJob;
use App\Domains\Notifications\Jobs\SendBroadcastGroupJob;
use App\Domains\Notifications\Jobs\SendBroadcastJob;
use App\Domains\Notifications\Models\Broadcast;
use App\Domains\Notifications\Models\PushSubscription;
use App\Domains\Notifications\Repositories\Contracts\BroadcastRepository;
use App\Domains\Notifications\Repositories\Contracts\PushSubscriptionRepository;
use App\Domains\Notifications\Services\BroadcastDeliveryService;
use App\Domains\Notifications\Services\BroadcastService;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Queue;
use Tests\Support\ExpoFake;

uses(RefreshDatabase::class);

/**
 * Runs the whole send as the queue does it: the batch of groups, then each group, then its receipts.
 */
function notificationsRunBroadcast(Broadcast $broadcast): void
{
    $subscriptions = app(PushSubscriptionRepository::class);
    $maxId = $subscriptions->maxId();

    app(BroadcastRepository::class)->markSendingIfDraft($broadcast->id, $subscriptions->countUpTo($maxId));

    (new SendBroadcastJob($broadcast->id, $maxId))->handle($subscriptions, app(BroadcastService::class));
}

beforeEach(function (): void {
    Cache::flush();
    CarbonImmutable::setTestNow('2026-12-22 10:00:00');
    $this->broadcast = Broadcast::factory()->create([
        'title_ar' => 'عنوان تجريبي',
        'title_en' => 'FIXTURE title',
        'body_ar' => 'نص تجريبي',
        'body_en' => 'FIXTURE body',
    ]);
});

afterEach(function (): void {
    CarbonImmutable::setTestNow();
});

it('sends each phone its own language', function (): void {
    Http::fake(ExpoFake::acceptAll());
    $arabic = PushSubscription::factory()->create(['locale' => PushLocale::Arabic]);
    $english = PushSubscription::factory()->create(['locale' => PushLocale::English]);

    notificationsRunBroadcast($this->broadcast);

    Http::assertSent(fn (Request $request): bool => $request->url() === ExpoFake::SEND_URL
        && collect($request->data())->contains(fn (array $message): bool => $message['to'] === $arabic->token
            && $message['title'] === 'عنوان تجريبي'
            && $message['body'] === 'نص تجريبي'
            && $message['channelId'] === 'news'
            && $message['sound'] === 'default'
            && $message['data'] === ['type' => 'news', 'destination' => 'none']));

    Http::assertSent(fn (Request $request): bool => $request->url() === ExpoFake::SEND_URL
        && collect($request->data())->contains(fn (array $message): bool => $message['to'] === $english->token
            && $message['title'] === 'FIXTURE title'
            && $message['body'] === 'FIXTURE body'));
});

it('sends a verse key only for destinations that use one', function (): void {
    Http::fake(ExpoFake::acceptAll());
    PushSubscription::factory()->create();
    $this->broadcast->update(['destination' => 'tafsir', 'verse_key' => '2:255']);

    notificationsRunBroadcast($this->broadcast);

    Http::assertSent(fn (Request $request): bool => $request->url() === ExpoFake::SEND_URL
        && collect($request->data())->contains(fn (array $message): bool => $message['data'] === ['type' => 'news', 'destination' => 'tafsir', 'verse_key' => '2:255']));
});

it('sends in groups of 100, the last group taking the rest', function (int $phones, array $groupSizes): void {
    Http::fake(ExpoFake::acceptAll());
    PushSubscription::factory()->count($phones)->create();

    notificationsRunBroadcast($this->broadcast);

    $sizes = collect(Http::recorded(fn (Request $request): bool => $request->url() === ExpoFake::SEND_URL))
        ->map(fn (array $pair): int => count($pair[0]->data()))
        ->values()
        ->all();

    expect($sizes)->toBe($groupSizes);
})->with([
    'one group of 100' => [100, [100]],
    'one more than 100' => [101, [100, 1]],
    '250 phones' => [250, [100, 100, 50]],
]);

it('matches tickets to phones by order and removes only the phone Expo says is gone', function (): void {
    $first = PushSubscription::factory()->create(['locale' => PushLocale::Arabic]);
    $gone = PushSubscription::factory()->create(['locale' => PushLocale::English]);
    $third = PushSubscription::factory()->create();

    Http::fake([
        ExpoFake::SEND_URL => Http::response(['data' => [
            ['status' => 'ok', 'id' => 'ticket-1'],
            ExpoFake::ticketError('DeviceNotRegistered'),
            ['status' => 'ok', 'id' => 'ticket-3'],
        ]]),
        ExpoFake::RECEIPTS_URL => Http::response(['data' => []]),
    ]);

    notificationsRunBroadcast($this->broadcast);

    expect(PushSubscription::query()->whereKey($gone->id)->exists())->toBeFalse()
        ->and(PushSubscription::query()->whereKey($first->id)->exists())->toBeTrue()
        ->and(PushSubscription::query()->whereKey($third->id)->exists())->toBeTrue();

    $broadcast = $this->broadcast->refresh();

    expect([$broadcast->recipients, $broadcast->accepted, $broadcast->failed, $broadcast->removed])->toBe([3, 2, 0, 1]);
});

it('keeps a phone that registered again after the send, even if Expo reports it gone', function (): void {
    $phone = PushSubscription::factory()->create(['last_seen_at' => CarbonImmutable::now()->addSecond()]);

    Http::fake([
        ExpoFake::SEND_URL => Http::response(['data' => [ExpoFake::ticketError('DeviceNotRegistered')]]),
    ]);

    app(BroadcastDeliveryService::class)->sendGroup($this->broadcast->id, [$phone->id]);

    expect(PushSubscription::query()->whereKey($phone->id)->exists())->toBeTrue();
    expect($this->broadcast->refresh()->failed)->toBe(1);
});

it('retries a group after a 429 that sent nothing, then sends it once', function (): void {
    $phone = PushSubscription::factory()->create();
    Http::fake([
        ExpoFake::SEND_URL => Http::sequence()
            ->push(['errors' => []], 429, ['Retry-After' => '45'])
            ->push(['data' => [['status' => 'ok', 'id' => 'ticket-x']]]),
        ExpoFake::RECEIPTS_URL => Http::response(['data' => []]),
    ]);

    $job = (new SendBroadcastGroupJob($this->broadcast->id, [$phone->id]))->withFakeQueueInteractions();

    // The first run is refused with 429 and releases the job; the second sends; the third finds the group claimed.
    $job->handle(app(BroadcastDeliveryService::class));
    $job->handle(app(BroadcastDeliveryService::class));
    $job->handle(app(BroadcastDeliveryService::class));

    $job->assertReleased(delay: 45);
    Http::assertSentCount(3);
    expect($this->broadcast->refresh()->accepted)->toBe(1);
});

it('counts a group as failed when the 429 comes on its last attempt', function (): void {
    $phones = PushSubscription::factory()->count(2)->create();
    Http::fake([ExpoFake::SEND_URL => Http::response(['errors' => []], 429, ['Retry-After' => '45'])]);
    $job = (new SendBroadcastGroupJob($this->broadcast->id, $phones->pluck('id')->all()))->withFakeQueueInteractions();
    $job->job->attempts = 4;

    $job->handle(app(BroadcastDeliveryService::class));

    $job->assertNotReleased();
    expect([$this->broadcast->refresh()->accepted, $this->broadcast->refresh()->failed])->toBe([0, 2]);
});

it('counts a group as failed on a 500 and never sends it again', function (): void {
    $phones = PushSubscription::factory()->count(2)->create();
    Http::fake([ExpoFake::SEND_URL => Http::response(['errors' => []], 500)]);
    $job = new SendBroadcastGroupJob($this->broadcast->id, $phones->pluck('id')->all());

    $job->handle(app(BroadcastDeliveryService::class));
    $job->handle(app(BroadcastDeliveryService::class));

    Http::assertSentCount(1);
    $broadcast = $this->broadcast->refresh();
    expect([$broadcast->accepted, $broadcast->failed, $broadcast->removed])->toBe([0, 2, 0]);
});

it('counts a group as failed on a timeout and never sends it again', function (): void {
    $phone = PushSubscription::factory()->create();
    $attempts = 0;
    Http::fake(function () use (&$attempts): void {
        $attempts++;

        throw new ConnectionException('FIXTURE timeout');
    });
    $job = new SendBroadcastGroupJob($this->broadcast->id, [$phone->id]);

    $job->handle(app(BroadcastDeliveryService::class));
    $job->handle(app(BroadcastDeliveryService::class));

    expect($attempts)->toBe(1);
    expect($this->broadcast->refresh()->failed)->toBe(1);
});

it('sends nothing when a group that already sent runs again', function (): void {
    $phone = PushSubscription::factory()->create();
    Http::fake(ExpoFake::acceptAll());
    $job = new SendBroadcastGroupJob($this->broadcast->id, [$phone->id]);

    $job->handle(app(BroadcastDeliveryService::class));
    $job->handle(app(BroadcastDeliveryService::class));

    Http::assertSent(fn (Request $request): bool => $request->url() === ExpoFake::SEND_URL);
    expect(collect(Http::recorded(fn (Request $request): bool => $request->url() === ExpoFake::SEND_URL))->count())->toBe(1);
});

it('sends each phone once when the whole send runs again after a phone was removed', function (): void {
    $phones = PushSubscription::factory()->count(101)->create();
    Http::fake(ExpoFake::acceptAll());

    notificationsRunBroadcast($this->broadcast);
    $phones->first()->delete();
    notificationsRunBroadcast($this->broadcast);

    $sent = collect(Http::recorded(fn (Request $request): bool => $request->url() === ExpoFake::SEND_URL))
        ->flatMap(fn (array $pair): array => array_column($pair[0]->data(), 'to'));

    expect($sent)->toHaveCount(101)
        ->and($sent->unique())->toHaveCount(101);
});

it('leaves out a phone deleted before its group runs', function (): void {
    $kept = PushSubscription::factory()->create();
    $deleted = PushSubscription::factory()->create();
    $deleted->delete();
    Http::fake(ExpoFake::acceptAll());

    (new SendBroadcastGroupJob($this->broadcast->id, [$kept->id, $deleted->id]))
        ->handle(app(BroadcastDeliveryService::class));

    Http::assertSent(fn (Request $request): bool => $request->url() === ExpoFake::SEND_URL
        && count($request->data()) === 1
        && $request->data()[0]['to'] === $kept->token);
});

it('marks the broadcast sent when every group has finished, even when one group failed', function (): void {
    PushSubscription::factory()->count(101)->create();
    $calls = 0;
    Http::fake([
        ExpoFake::SEND_URL => function (Request $request) use (&$calls) {
            $calls++;

            return $calls === 1
                ? Http::response(['errors' => []], 500)
                : Http::response(['data' => array_map(
                    static fn (array $message): array => ['status' => 'ok', 'id' => ExpoFake::ticketFor((string) $message['to'])],
                    $request->data(),
                )]);
        },
        ExpoFake::RECEIPTS_URL => Http::response(['data' => []]),
    ]);

    notificationsRunBroadcast($this->broadcast);

    $broadcast = $this->broadcast->refresh();

    expect($broadcast->status)->toBe(BroadcastStatus::Sent)
        ->and($broadcast->sent_at)->not->toBeNull()
        ->and([$broadcast->recipients, $broadcast->accepted, $broadcast->failed])->toBe([101, 1, 100]);
});

it('finishes a broadcast with zero recipients without calling Expo', function (): void {
    Http::fake(ExpoFake::acceptAll());

    notificationsRunBroadcast($this->broadcast);

    expect($this->broadcast->refresh()->status)->toBe(BroadcastStatus::Sent);
    Http::assertNothingSent();
});

it('queues the receipts 15 minutes after a group that was accepted', function (): void {
    Queue::fake();
    $phone = PushSubscription::factory()->create();
    Http::fake(ExpoFake::acceptAll());

    app(BroadcastDeliveryService::class)->sendGroup($this->broadcast->id, [$phone->id]);

    Queue::assertPushed(CheckBroadcastReceiptsJob::class, fn (CheckBroadcastReceiptsJob $job): bool => $job->broadcastId === $this->broadcast->id
        && count($job->tickets) === 1);
});

it('keeps the token out of the queued payload and out of the logs', function (): void {
    Log::spy();
    $phone = PushSubscription::factory()->create();
    Http::fake([ExpoFake::SEND_URL => Http::response(['errors' => []], 500)]);
    $job = new SendBroadcastGroupJob($this->broadcast->id, [$phone->id]);

    $job->handle(app(BroadcastDeliveryService::class));

    expect(serialize($job))->not->toContain($phone->token);
    Log::shouldNotHaveReceived('error');
    Log::shouldNotHaveReceived('warning');
    Log::shouldNotHaveReceived('info');
});
