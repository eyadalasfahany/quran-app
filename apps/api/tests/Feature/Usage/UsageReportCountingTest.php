<?php

declare(strict_types=1);

use App\Domains\Usage\Models\UsageDailyTotal;
use App\Domains\Usage\Models\UsageReportReceipt;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Log\Events\MessageLogged;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Tests\Support\UsageReportFixture;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    UsageReportFixture::configure();
});

afterEach(function (): void {
    CarbonImmutable::setTestNow();
});

/** @return array<string, int> */
function usageTotals(string $metric, bool $proven = false): array
{
    return UsageDailyTotal::query()
        ->where('metric', $metric)
        ->where('proven', $proven)
        ->get()
        ->mapWithKeys(fn (UsageDailyTotal $row): array => [$row->platform->value => $row->value])
        ->all();
}

function usageValue(string $metric, bool $proven = false): int
{
    return (int) UsageDailyTotal::query()->where('metric', $metric)->where('proven', $proven)->sum('value');
}

function usageReports(string $metric, bool $proven = false): int
{
    return (int) UsageDailyTotal::query()->where('metric', $metric)->where('proven', $proven)->sum('reports');
}

it('counts a stub report from an iPhone as unproven, with the stub accepted while allow_stub is off', function (): void {
    config(['fiqh.attestation.allow_stub' => false]);

    $response = $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body())
        ->assertOk()
        ->assertExactJson(['pass' => null]);

    expect((string) $response->headers->get('Cache-Control'))->toContain('no-store');

    expect(usageValue('readers'))->toBe(1)
        ->and(usageValue('readers', proven: true))->toBe(0)
        ->and(usageValue('pages'))->toBe(3)
        ->and(usageValue('ayahs'))->toBe(20)
        ->and(usageValue('tasbih'))->toBe(33)
        ->and(usageValue('streak_1_6'))->toBe(1)
        ->and(usageValue('streak_none'))->toBe(0)
        ->and(usageTotals('readers'))->toBe(['ios' => 1]);
});

it('counts a stub report from an Android phone on the android row', function (): void {
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['platform' => 'android']))
        ->assertOk();

    expect(usageTotals('readers'))->toBe(['android' => 1]);
});

it('marks a reader of the Quran only when the report has pages, and counts the new week and month flags', function (): void {
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['pages' => 0, 'first_of_week' => true, 'first_of_month' => true]))
        ->assertOk();

    expect(usageValue('readers_quran'))->toBe(0)
        ->and(usageValue('readers_new_week'))->toBe(1)
        ->and(usageValue('readers_new_month'))->toBe(1);
});

it('clamps numbers above their ceilings and never refuses them', function (): void {
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body([
        'pages' => 5000,
        'ayahs' => 99999,
        'reading_minutes' => 3000,
        'listening_minutes' => 1441,
        'tasbih' => 60000,
        'azkar_sessions' => 61,
        'hadith_read' => 2001,
        'duas_read' => 1_000_000,
        'badges' => ['bronze' => 9999, 'silver' => 500, 'gold' => 501, 'platinum' => 1],
    ]))->assertOk();

    expect(usageValue('pages'))->toBe(1300)
        ->and(usageValue('ayahs'))->toBe(13000)
        ->and(usageValue('reading_minutes'))->toBe(1440)
        ->and(usageValue('listening_minutes'))->toBe(1440)
        ->and(usageValue('tasbih'))->toBe(50000)
        ->and(usageValue('azkar_sessions'))->toBe(60)
        ->and(usageValue('hadith_read'))->toBe(2000)
        ->and(usageValue('duas_read'))->toBe(2000)
        ->and(usageValue('badges_bronze'))->toBe(500)
        ->and(usageValue('badges_silver'))->toBe(500)
        ->and(usageValue('badges_gold'))->toBe(500)
        ->and(usageValue('badges_platinum'))->toBe(1);
});

it('accepts the last 14 days and tomorrow, and refuses the days outside that window', function (int|string $day, int $status): void {
    $date = is_int($day) ? UsageReportFixture::daysAgo($day) : $day;

    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['date' => $date]))
        ->assertStatus($status);
})->with([
    'fourteen days back' => [14, 200],
    'fifteen days back' => [15, 422],
    'tomorrow' => [-1, 200],
    'the day after tomorrow' => [-2, 422],
    'not a date' => ['21/12/2026', 422],
]);

it('counts a retried report once and answers the retry the same way', function (): void {
    $body = UsageReportFixture::body();

    $this->postJson('/api/v1/usage/daily-reports', $body)->assertOk();
    $this->postJson('/api/v1/usage/daily-reports', $body)->assertOk()->assertExactJson(['pass' => null]);

    expect(usageValue('readers'))->toBe(1)
        ->and(usageValue('pages'))->toBe(3);
});

it('adds the reports of two phones on one day', function (): void {
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['proof' => 'stub:v1:phone-one-0000000001']))->assertOk();
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['proof' => 'stub:v1:phone-two-0000000002', 'pages' => 4]))->assertOk();

    expect(usageValue('readers'))->toBe(2)
        ->and(usageReports('readers'))->toBe(2)
        ->and(usageValue('pages'))->toBe(7);
});

it('keeps the same phone on two days as two receipts that cannot be linked', function (): void {
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body())->assertOk();
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['date' => UsageReportFixture::daysAgo(2)]))->assertOk();

    $receipts = UsageReportReceipt::query()->pluck('receipt')->all();

    expect($receipts)->toHaveCount(2)
        ->and($receipts[0])->not->toBe($receipts[1])
        ->and(usageValue('readers'))->toBe(2);
});

it('issues a pass after a good Play Integrity check and counts the report as proven', function (): void {
    $body = UsageReportFixture::body(['platform' => 'android']);
    $body['proof'] = UsageReportFixture::playProof($body);

    $response = $this->postJson('/api/v1/usage/daily-reports', $body)->assertOk();

    $pass = $response->json('pass');

    expect($pass)->toStartWith('v1.')
        ->and(usageValue('readers', proven: true))->toBe(1)
        ->and(usageTotals('readers', proven: true))->toBe(['android' => 1]);
});

it('gives a pass valid 25 to 35 days from the check', function (): void {
    $body = UsageReportFixture::body(['platform' => 'android']);
    $body['proof'] = UsageReportFixture::playProof($body);

    $pass = $this->postJson('/api/v1/usage/daily-reports', $body)->json('pass');
    $expiry = (int) explode('.', (string) $pass)[1];
    $now = CarbonImmutable::now()->getTimestamp();

    expect($expiry - $now)->toBeGreaterThanOrEqual(25 * 86400)
        ->and($expiry - $now)->toBeLessThanOrEqual(35 * 86400);
});

it('uses a valid pass with a stub proof as proven, and refuses an expired, tampered or other phone pass as unproven', function (): void {
    $body = UsageReportFixture::body(['platform' => 'android']);
    $body['proof'] = UsageReportFixture::playProof($body);
    $pass = (string) $this->postJson('/api/v1/usage/daily-reports', $body)->json('pass');

    $stub = fn (array $changes = []) => UsageReportFixture::body(array_replace([
        'platform' => 'android',
        'proof' => 'stub:v1:'.UsageReportFixture::INSTALL_ID,
        'pass' => $pass,
    ], $changes));

    // A valid pass counts as proven, for a later day.
    $this->postJson('/api/v1/usage/daily-reports', $stub(['date' => UsageReportFixture::daysAgo(2)]))->assertOk();
    expect(usageValue('readers', proven: true))->toBe(2);

    // A tampered expiry date, a changed mac and another phone's install id all count as unproven.
    $parts = explode('.', $pass);
    $tampered = 'v1.'.($parts[1] + 1).'.'.$parts[2];
    $this->postJson('/api/v1/usage/daily-reports', $stub(['date' => UsageReportFixture::daysAgo(3), 'pass' => $tampered]))->assertOk()->assertExactJson(['pass' => null]);
    $this->postJson('/api/v1/usage/daily-reports', $stub(['date' => UsageReportFixture::daysAgo(4), 'proof' => 'stub:v1:other-phone-000000001']))->assertOk();
    $this->postJson('/api/v1/usage/daily-reports', $stub(['date' => UsageReportFixture::daysAgo(5), 'pass' => null]))->assertOk();

    expect(usageValue('readers', proven: true))->toBe(2)
        ->and(usageValue('readers'))->toBe(3);

    // An expired pass counts as unproven.
    CarbonImmutable::setTestNow(CarbonImmutable::now('UTC')->addDays(55));
    $this->postJson('/api/v1/usage/daily-reports', $stub(['date' => UsageReportFixture::daysAgo(1)]))->assertOk();

    expect(usageValue('readers', proven: true))->toBe(2)
        ->and(usageValue('readers'))->toBe(4);
});

it('counts a report unproven, with no pass, when Google refuses the Play Integrity token', function (): void {
    $body = UsageReportFixture::body(['platform' => 'android']);
    $body['proof'] = UsageReportFixture::playProof($body, ['requestDetails' => ['requestPackageName' => 'com.example.other']]);

    $this->postJson('/api/v1/usage/daily-reports', $body)->assertOk()->assertExactJson(['pass' => null]);

    expect(usageValue('readers'))->toBe(1)
        ->and(usageValue('readers', proven: true))->toBe(0);
});

it('counts a report unproven, with no pass, when Google cannot be reached', function (): void {
    $body = UsageReportFixture::body(['platform' => 'android', 'proof' => 'playintegrity:v1:'.UsageReportFixture::INSTALL_ID.':play-token-fixture']);
    Http::fake([
        'https://oauth2.googleapis.com/token' => Http::response('', 500),
        'https://playintegrity.googleapis.com/*' => Http::response('', 500),
    ]);

    $this->postJson('/api/v1/usage/daily-reports', $body)->assertOk()->assertExactJson(['pass' => null]);

    expect(usageValue('readers'))->toBe(1)
        ->and(usageValue('readers', proven: true))->toBe(0);
});

it('proves an iPhone report with App Attest, issues a pass, and stores no key', function (): void {
    $proof = UsageReportFixture::appAttestProof();
    $body = UsageReportFixture::body(['proof' => $proof['proof']]);

    $pass = $this->postJson('/api/v1/usage/daily-reports', $body)->assertOk()->json('pass');

    expect($pass)->toStartWith('v1.')
        ->and(usageValue('readers', proven: true))->toBe(1)
        ->and(usageTotals('readers', proven: true))->toBe(['ios' => 1])
        ->and(DB::table('fiqh_attest_keys')->count())->toBe(0);
});

it('counts an App Attest report unproven when the challenge is reused', function (): void {
    $proof = UsageReportFixture::appAttestProof();
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['proof' => $proof['proof']]))->assertOk();

    $reused = UsageReportFixture::appAttestProof($proof['challenge']);
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['date' => UsageReportFixture::daysAgo(2), 'proof' => $reused['proof']]))
        ->assertOk()
        ->assertExactJson(['pass' => null]);

    expect(usageValue('readers') + usageValue('readers', proven: true))->toBe(2)
        ->and(usageValue('readers', proven: true))->toBe(1);
});

it('counts an App Attest report unproven when the install id is not the one attested', function (): void {
    $proof = UsageReportFixture::appAttestProof(null, 'someone-else-0000000001');

    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['proof' => $proof['proof']]))
        ->assertOk()
        ->assertExactJson(['pass' => null]);

    expect(usageValue('readers'))->toBe(1)
        ->and(usageValue('readers', proven: true))->toBe(0);
});

it('counts a report unproven when the challenge was never issued', function (): void {
    $proof = UsageReportFixture::appAttestProof(str_repeat('A', 43));

    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['proof' => $proof['proof']]))
        ->assertOk()
        ->assertExactJson(['pass' => null]);

    expect(usageValue('readers'))->toBe(1)
        ->and(usageValue('readers', proven: true))->toBe(0);
});

it('counts a stub then a real proof on one day once, and keeps the first', function (): void {
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body())->assertOk();

    $proof = UsageReportFixture::appAttestProof();
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['proof' => $proof['proof']]))
        ->assertOk()
        ->assertExactJson(['pass' => null]);

    expect(usageValue('readers'))->toBe(1)
        ->and(usageValue('readers', proven: true))->toBe(0)
        ->and(UsageReportReceipt::query()->count())->toBe(1);
});

it('refuses the proof forms that are not accepted, or that do not match the platform, with 422', function (array $changes): void {
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body($changes))
        ->assertStatus(422)
        ->assertJsonPath('code', 'usage_proof_invalid');

    expect(UsageDailyTotal::query()->count())->toBe(0);
})->with([
    'the old appattest form' => [['proof' => 'appattest:v1:abc:def']],
    'an unknown prefix' => [['proof' => 'hello:v1:whatever-long-enough-0001']],
    'a short stub id' => [['proof' => 'stub:v1:short']],
    'an App Attest key on Android' => [['platform' => 'android', 'proof' => 'appattestkey:v1:'.UsageReportFixture::INSTALL_ID.':'.str_repeat('A', 43).'=:'.str_repeat('B', 43).':abcd']],
    'a Play token on iPhone' => [['proof' => 'playintegrity:v1:'.UsageReportFixture::INSTALL_ID.':play-token-fixture']],
]);

it('refuses a missing field with 422 and never echoes the proof', function (): void {
    $body = UsageReportFixture::body(['proof' => 'stub:v1:'.str_repeat('Z', 30)]);
    unset($body['pages']);

    $response = $this->postJson('/api/v1/usage/daily-reports', $body)->assertStatus(422);

    expect($response->getContent())->not->toContain('stub:v1:'.str_repeat('Z', 30))
        ->and(UsageDailyTotal::query()->count())->toBe(0);
});

it('refuses with 503 and counts nothing when the pepper is missing', function (): void {
    config(['fiqh.attestation.pepper' => '']);

    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body())
        ->assertStatus(503)
        ->assertJsonPath('code', 'usage_unavailable');

    expect(UsageDailyTotal::query()->count())->toBe(0)
        ->and(UsageReportReceipt::query()->count())->toBe(0);
});

it('answers the 31st report in a minute from one address with 429', function (): void {
    for ($i = 1; $i <= 30; $i++) {
        $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['proof' => 'stub:v1:phone-rate-'.str_pad((string) $i, 7, '0', STR_PAD_LEFT)]))
            ->assertOk();
    }

    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body())->assertStatus(429);
});

it('stores no install id, key id, proof, pass or address in either table, nor logs them', function (): void {
    $logged = [];
    Event::listen(MessageLogged::class, function (MessageLogged $event) use (&$logged): void {
        $logged[] = $event->message.' '.json_encode($event->context);
    });

    $proof = UsageReportFixture::appAttestProof();
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['proof' => $proof['proof']]))->assertOk();
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['platform' => 'android', 'proof' => 'stub:v1:'.str_repeat('q', 20), 'pass' => 'v1.1.x']))->assertOk();

    $columns = Schema::getColumnListing('usage_daily_totals');
    $receiptColumns = Schema::getColumnListing('usage_report_receipts');

    expect($columns)->toBe(['id', 'date', 'platform', 'proven', 'metric', 'value', 'reports', 'created_at', 'updated_at'])
        ->and($receiptColumns)->toBe(['receipt', 'expires_at']);

    $receipts = UsageReportReceipt::query()->pluck('receipt')->all();
    $dump = implode(' ', $logged).' '.json_encode(UsageDailyTotal::query()->get()->toArray()).' '.implode(' ', $receipts);

    expect($receipts)->toHaveCount(2)
        ->and(array_filter($receipts, static fn (string $receipt): bool => preg_match('/^[a-f0-9]{64}$/', $receipt) === 1))->toHaveCount(2)
        ->and($dump)->not->toContain(UsageReportFixture::INSTALL_ID)
        ->and($dump)->not->toContain($proof['proof'])
        ->and($dump)->not->toContain('str_repeat')
        ->and($dump)->not->toContain('v1.1.x');
});

it('prunes receipts once they expire and keeps the live ones', function (): void {
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body())->assertOk();
    $live = UsageReportReceipt::query()->value('receipt');

    UsageReportReceipt::query()->create([
        'receipt' => str_repeat('c', 64),
        'expires_at' => CarbonImmutable::now('UTC')->subDay(),
    ]);

    $this->artisan('model:prune', ['--model' => [UsageReportReceipt::class]])->assertSuccessful();

    expect(UsageReportReceipt::query()->pluck('receipt')->all())->toBe([$live]);
});
