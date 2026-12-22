<?php

declare(strict_types=1);

use App\Domains\Usage\Models\UsageBadgeTotal;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\UsageReportFixture;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    UsageReportFixture::configure();
    // Stable ids from the catalog file; the file is regenerated, so no test relies on its length or order.
    $this->known = ['pages.total.1', 'surah.2'];
});

afterEach(function (): void {
    CarbonImmutable::setTestNow();
});

function badgeEarned(string $badgeId, bool $proven = false): int
{
    return (int) UsageBadgeTotal::query()->where('badge_id', $badgeId)->where('proven', $proven)->sum('earned');
}

it('counts each listed catalogued badge once per report', function (): void {
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['badge_ids' => $this->known]))->assertOk();

    foreach ($this->known as $id) {
        expect(badgeEarned($id))->toBe(1);
    }

    expect(UsageBadgeTotal::query()->count())->toBe(2);
});

it('ignores an unknown badge id without refusing the report', function (): void {
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['badge_ids' => [$this->known[0], 'not.in.the.catalog']]))
        ->assertOk();

    expect(badgeEarned($this->known[0]))->toBe(1)
        ->and(UsageBadgeTotal::query()->where('badge_id', 'not.in.the.catalog')->exists())->toBeFalse();
});

it('adds nothing for a retried report', function (): void {
    $body = UsageReportFixture::body(['badge_ids' => $this->known]);

    $this->postJson('/api/v1/usage/daily-reports', $body)->assertOk();
    $this->postJson('/api/v1/usage/daily-reports', $body)->assertOk();

    expect(badgeEarned($this->known[0]))->toBe(1)
        ->and(badgeEarned($this->known[1]))->toBe(1);
});

it('refuses more than 500 badge ids with 422 and counts nothing', function (): void {
    $ids = array_map(static fn (int $i): string => 'bulk.'.$i, range(1, 501));

    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['badge_ids' => $ids]))->assertStatus(422);

    expect(UsageBadgeTotal::query()->count())->toBe(0);
});

it('refuses a repeated badge id with 422 and counts nothing', function (): void {
    $this->postJson('/api/v1/usage/daily-reports', UsageReportFixture::body(['badge_ids' => [$this->known[0], $this->known[0]]]))
        ->assertStatus(422);

    expect(UsageBadgeTotal::query()->count())->toBe(0);
});

it('signs the badge ids, so a proof made without them does not check', function (): void {
    $body = UsageReportFixture::body(['platform' => 'android', 'badge_ids' => $this->known]);
    $body['proof'] = UsageReportFixture::playProof(array_replace($body, ['badge_ids' => []]));

    $this->postJson('/api/v1/usage/daily-reports', $body)->assertOk()->assertExactJson(['pass' => null]);

    expect(UsageBadgeTotal::query()->where('proven', true)->exists())->toBeFalse();
});

it('counts a proven badge report with a Play check that signs the same ids', function (): void {
    $body = UsageReportFixture::body(['platform' => 'android', 'badge_ids' => $this->known]);
    $body['proof'] = UsageReportFixture::playProof($body);

    $this->postJson('/api/v1/usage/daily-reports', $body)->assertOk();

    expect(badgeEarned($this->known[0], proven: true))->toBe(1);
});

it('keeps the badge catalog file to unique ids with a known tier and names', function (): void {
    $path = resource_path('usage/badges.json');
    $decoded = json_decode((string) file_get_contents($path), true);

    expect($decoded)->toBeArray()->not->toBeEmpty();

    $ids = array_column($decoded, 'id');

    expect(count(array_unique($ids)))->toBe(count($ids));

    foreach ($decoded as $entry) {
        expect($entry)->toHaveKeys(['id', 'tier', 'ar', 'en'])
            ->and(in_array($entry['tier'], ['bronze', 'silver', 'gold', 'platinum'], true))->toBeTrue()
            ->and(strlen($entry['id']))->toBeLessThanOrEqual(64);
    }
});
