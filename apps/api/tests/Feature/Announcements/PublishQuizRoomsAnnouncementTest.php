<?php

declare(strict_types=1);

use App\Domains\Announcements\Models\Announcement;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

function publishQuizRooms(): void
{
    (require database_path('migrations/2026_12_25_120000_publish_quiz_rooms_announcement.php'))->up();
}

it('keeps the current announcement until its start, then shows the quiz rooms one with its image', function (): void {
    Storage::fake('r2');
    $this->travelTo(CarbonImmutable::parse('2026-12-25 12:00:00', 'UTC'));
    $current = Announcement::factory()->create(['is_published' => true, 'starts_at' => null, 'ends_at' => null]);

    publishQuizRooms();

    $this->getJson('/api/v1/announcements/current')->assertOk()->assertJsonPath('id', $current->id);

    $this->travelTo(CarbonImmutable::parse('2026-12-26 09:00:00', 'UTC'));
    $this->getJson('/api/v1/announcements/current')->assertOk()
        ->assertJsonPath('title.ar', 'العب مع أهلك وأصحابك')
        ->assertJsonCount(4, 'items')
        ->assertJsonPath('items.0.destination', 'quiz')
        ->assertJsonPath('items.3.title.en', 'Challenge a friend');

    Storage::disk('r2')->assertExists((string) Announcement::query()->latest('id')->firstOrFail()->image_key);
});

it('is still created, without an image, when the image host fails', function (): void {
    Storage::shouldReceive('disk')->with('r2')->andThrow(new RuntimeException('unreachable'));
    Announcement::factory()->create();

    publishQuizRooms();

    expect(Announcement::query()->latest('id')->firstOrFail())
        ->title_en->toBe('Play with family and friends')
        ->image_key->toBeNull();
});

it('adds nothing to a database without announcements', function (): void {
    publishQuizRooms();

    expect(Announcement::query()->count())->toBe(0);
});
