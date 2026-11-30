<?php

declare(strict_types=1);

use App\Domains\Announcements\Enums\AnnouncementDestination;
use App\Domains\Announcements\Models\Announcement;
use App\Domains\Announcements\Models\AnnouncementItem;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->withHeaders(['Accept' => 'application/json']);
});

it('returns 204 when nothing is published', function (): void {
    Announcement::factory()->withItems()->create();

    $this->getJson('/api/v1/announcements/current')->assertNoContent();
});

it('returns the newest live announcement by start date', function (): void {
    $today = Announcement::factory()->published()->withItems()->create(['starts_at' => now()->subMinute()]);
    Announcement::factory()->published()->withItems()->create(['starts_at' => now()->subDay()]);

    $this->getJson('/api/v1/announcements/current')
        ->assertOk()
        ->assertJsonPath('id', $today->id)
        ->assertHeader('ETag');
});

it('falls back to published_at when starts_at is null', function (): void {
    $publishedNow = Announcement::factory()->published()->withItems()->create(['starts_at' => null]);
    Announcement::factory()->published()->withItems()->create(['starts_at' => now()->subDay()]);

    $this->getJson('/api/v1/announcements/current')->assertOk()->assertJsonPath('id', $publishedNow->id);
});

it('ignores drafts, future starts and past ends', function (): void {
    Announcement::factory()->withItems()->create();
    Announcement::factory()->scheduled()->withItems()->create();
    Announcement::factory()->expired()->withItems()->create();

    $this->getJson('/api/v1/announcements/current')->assertNoContent();
});

it('returns the exact shape with the items in position order', function (): void {
    $announcement = Announcement::factory()->published()->create([
        'intro_ar' => 'مقدمة تجريبية',
        'intro_en' => 'FIXTURE intro',
    ]);
    // Created out of order: position, not id, decides the order.
    AnnouncementItem::factory()->for($announcement)->create(['position' => 1, 'title_en' => 'FIXTURE second', 'destination' => AnnouncementDestination::None]);
    AnnouncementItem::factory()->for($announcement)->create(['position' => 0, 'title_en' => 'FIXTURE first', 'destination' => AnnouncementDestination::Tafsir, 'verse_key' => '2:255']);

    $this->getJson('/api/v1/announcements/current')
        ->assertOk()
        ->assertExactJson([
            'id' => $announcement->id,
            'title' => ['ar' => 'نص تجريبي ١', 'en' => 'FIXTURE announcement 1'],
            'intro' => ['ar' => 'مقدمة تجريبية', 'en' => 'FIXTURE intro'],
            'image_url' => null,
            'items' => [
                [
                    'title' => ['ar' => 'عنصر تجريبي', 'en' => 'FIXTURE first'],
                    'body' => ['ar' => 'سطر تجريبي', 'en' => 'FIXTURE item line'],
                    'destination' => 'tafsir',
                    'verse_key' => '2:255',
                ],
                [
                    'title' => ['ar' => 'عنصر تجريبي', 'en' => 'FIXTURE second'],
                    'body' => ['ar' => 'سطر تجريبي', 'en' => 'FIXTURE item line'],
                    'destination' => 'none',
                    'verse_key' => null,
                ],
            ],
        ]);
});

it('returns a null intro and drops a verse key the destination does not use', function (): void {
    $announcement = Announcement::factory()->published()->create();
    AnnouncementItem::factory()->for($announcement)->create(['destination' => AnnouncementDestination::Seerah, 'verse_key' => '2:255']);

    $this->getJson('/api/v1/announcements/current')
        ->assertOk()
        ->assertJsonPath('intro', null)
        ->assertJsonPath('items.0.verse_key', null);
});

it('returns the public R2 URL for the image', function (): void {
    Announcement::factory()->published()->withItems()->create(['image_key' => 'announcements/abc.webp']);

    $this->getJson('/api/v1/announcements/current')
        ->assertOk()
        ->assertJsonPath('image_url', 'https://audio.taybah-app.com/announcements/abc.webp');
});
