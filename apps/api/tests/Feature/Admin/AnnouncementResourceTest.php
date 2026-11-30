<?php

declare(strict_types=1);

use App\Domains\Announcements\Enums\AnnouncementDestination;
use App\Domains\Announcements\Models\Announcement;
use App\Filament\Resources\Announcements\Pages\CreateAnnouncement;
use App\Filament\Resources\Announcements\Pages\EditAnnouncement;
use App\Filament\Resources\Announcements\Pages\ListAnnouncements;
use App\Models\User;
use Carbon\CarbonImmutable;
use Filament\Forms\Components\Repeater;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Livewire\Livewire;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    config(['admin.emails' => ['admin@example.com']]);
    Storage::fake('r2');
    $this->undoRepeaterFake = Repeater::fake();

    $this->actingAs(User::factory()->create([
        'email' => 'admin@example.com',
        'app_authentication_secret' => 'JBSWY3DPEHPK3PXP',
    ]));
});

afterEach(function (): void {
    ($this->undoRepeaterFake)();
});

/**
 * @return array<string, mixed>
 */
function announcementItem(array $overrides = []): array
{
    return array_merge([
        'title_ar' => 'عنصر تجريبي',
        'title_en' => 'FIXTURE item',
        'body_ar' => 'سطر تجريبي',
        'body_en' => 'FIXTURE item line',
        'destination' => AnnouncementDestination::Seerah->value,
        'verse_key' => null,
    ], $overrides);
}

/**
 * @return array<string, mixed>
 */
function announcementForm(array $overrides = []): array
{
    return array_merge([
        'title_ar' => 'نص تجريبي ١',
        'title_en' => 'FIXTURE announcement 1',
        'is_published' => true,
        'items' => [announcementItem()],
    ], $overrides);
}

it('lists announcements under What\'s new', function (): void {
    $announcement = Announcement::factory()->published()->withItems()->create();

    Livewire::test(ListAnnouncements::class)
        ->assertOk()
        ->assertCanSeeTableRecords([$announcement]);
});

it('creates a published announcement with its items in order and sets published_at', function (): void {
    Livewire::test(CreateAnnouncement::class)
        ->fillForm(announcementForm([
            'intro_ar' => 'مقدمة تجريبية',
            'intro_en' => 'FIXTURE intro',
            'items' => [
                announcementItem(['title_en' => 'FIXTURE first', 'destination' => 'tafsir', 'verse_key' => '2:255']),
                announcementItem(['title_en' => 'FIXTURE second', 'destination' => 'none']),
            ],
        ]))
        ->call('create')
        ->assertHasNoFormErrors();

    $announcement = Announcement::query()->with('items')->sole();

    expect($announcement->is_published)->toBeTrue()
        ->and($announcement->published_at)->not->toBeNull()
        ->and($announcement->intro_en)->toBe('FIXTURE intro')
        ->and($announcement->items->pluck('title_en')->all())->toBe(['FIXTURE first', 'FIXTURE second'])
        ->and($announcement->items->pluck('position')->all())->toBe([1, 2])
        ->and($announcement->items[0]->destination)->toBe(AnnouncementDestination::Tafsir)
        ->and($announcement->items[0]->verse_key)->toBe('2:255');
});

it('requires at least one item and at most six', function (): void {
    Livewire::test(CreateAnnouncement::class)
        ->fillForm(announcementForm(['items' => []]))
        ->call('create')
        ->assertHasFormErrors(['items']);

    Livewire::test(CreateAnnouncement::class)
        ->fillForm(announcementForm(['items' => array_fill(0, 7, announcementItem())]))
        ->call('create')
        ->assertHasFormErrors(['items']);

    Livewire::test(CreateAnnouncement::class)
        ->fillForm(announcementForm(['items' => array_fill(0, 6, announcementItem())]))
        ->call('create')
        ->assertHasNoFormErrors();

    expect(Announcement::query()->sole()->items()->count())->toBe(6);
});

it('requires both languages and the length limits on an item', function (): void {
    Livewire::test(CreateAnnouncement::class)
        ->fillForm(announcementForm(['items' => [announcementItem(['title_ar' => null, 'body_en' => str_repeat('x', 121)])]]))
        ->call('create')
        ->assertHasFormErrors(['items.0.title_ar' => 'required', 'items.0.body_en' => 'max']);

    expect(Announcement::query()->count())->toBe(0);
});

it('requires a verse key for a tafsir item', function (): void {
    Livewire::test(CreateAnnouncement::class)
        ->fillForm(announcementForm(['items' => [announcementItem(['destination' => 'tafsir'])]]))
        ->call('create')
        ->assertHasFormErrors(['items.0.verse_key' => 'required']);

    expect(Announcement::query()->count())->toBe(0);
});

it('rejects 115:1 and 1:8 on an ayah item', function (string $verseKey): void {
    Livewire::test(CreateAnnouncement::class)
        ->fillForm(announcementForm(['items' => [announcementItem(['destination' => 'ayah', 'verse_key' => $verseKey])]]))
        ->call('create')
        ->assertHasFormErrors(['items.0.verse_key']);

    expect(Announcement::query()->count())->toBe(0);
})->with(['115:1', '1:8']);

it('needs the intro in both languages or neither', function (): void {
    Livewire::test(CreateAnnouncement::class)
        ->fillForm(announcementForm(['intro_ar' => 'مقدمة تجريبية']))
        ->call('create')
        ->assertHasFormErrors(['intro_en' => 'required_with']);
});

it('serves the stored image to the edit preview from the panel origin', function (): void {
    $hash = str_repeat('ab', 32);
    Storage::disk('r2')->put("announcements/{$hash}.webp", 'FIXTURE webp bytes');
    $announcement = Announcement::factory()->withItems()->create(['image_key' => "announcements/{$hash}.webp"]);

    Livewire::test(EditAnnouncement::class, ['record' => $announcement->getRouteKey()])
        ->assertOk()
        ->call('save')
        ->assertHasNoFormErrors();

    expect($announcement->refresh()->image_key)->toBe("announcements/{$hash}.webp");

    $this->get("/admin/announcement-images/{$hash}")
        ->assertOk()
        ->assertHeader('Content-Type', 'image/webp')
        ->assertContent('FIXTURE webp bytes');

    $this->get('/admin/announcement-images/'.str_repeat('cd', 32))->assertNotFound();
    $this->get('/admin/announcement-images/not-a-hash')->assertNotFound();
});

it('keeps the image preview behind the admin sign-in', function (): void {
    auth()->logout();

    $this->get('/admin/announcement-images/'.str_repeat('ab', 32))->assertRedirect('/admin/login');
});

it('stores an uploaded image on r2 as webp', function (): void {
    Livewire::test(CreateAnnouncement::class)
        ->fillForm(announcementForm(['image_key' => UploadedFile::fake()->image('feature.png', 2400, 1200)]))
        ->call('create')
        ->assertHasNoFormErrors();

    $key = Announcement::query()->sole()->image_key;

    expect($key)->toMatch('/^announcements\/[0-9a-f]{64}\.webp$/');
    Storage::disk('r2')->assertExists((string) $key);

    $bytes = (string) Storage::disk('r2')->get((string) $key);
    $size = getimagesizefromstring($bytes);

    expect(hash('sha256', $bytes))->toBe(substr((string) $key, 14, 64))
        ->and($size)->not->toBeFalse()
        ->and($size['mime'] ?? null)->toBe('image/webp')
        ->and($size[0] ?? null)->toBe(1600);
});

it('rejects an SVG upload', function (): void {
    $svg = UploadedFile::fake()->createWithContent('logo.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>');

    Livewire::test(CreateAnnouncement::class)
        ->fillForm(announcementForm(['image_key' => $svg]))
        ->call('create')
        ->assertHasFormErrors(['image_key']);

    expect(Announcement::query()->count())->toBe(0)
        ->and(Storage::disk('r2')->allFiles())->toBe([]);
});

it('does not reset published_at when republished', function (): void {
    $firstPublished = CarbonImmutable::parse('2026-11-01 09:00:00');
    $this->travelTo($firstPublished);
    $announcement = Announcement::factory()->published()->withItems()->create();
    $this->travelBack();

    Livewire::test(EditAnnouncement::class, ['record' => $announcement->getRouteKey()])
        ->fillForm(['is_published' => false])
        ->call('save')
        ->assertHasNoFormErrors();

    Livewire::test(EditAnnouncement::class, ['record' => $announcement->getRouteKey()])
        ->fillForm(['is_published' => true])
        ->call('save')
        ->assertHasNoFormErrors();

    $announcement->refresh();

    expect($announcement->is_published)->toBeTrue()
        ->and($announcement->published_at?->equalTo($firstPublished))->toBeTrue();
});

it('accepts an end date without a start date and rejects an end before the start', function (): void {
    Livewire::test(CreateAnnouncement::class)
        ->fillForm(announcementForm(['ends_at' => '2026-12-31 12:00']))
        ->call('create')
        ->assertHasNoFormErrors();

    Livewire::test(CreateAnnouncement::class)
        ->fillForm(announcementForm(['starts_at' => '2026-12-31 12:00', 'ends_at' => '2026-12-30 12:00']))
        ->call('create')
        ->assertHasFormErrors(['ends_at']);
});

function pngBytes(int $width, int $height): string
{
    $image = imagecreatetruecolor($width, $height);
    ob_start();
    imagepng($image);

    return (string) ob_get_clean();
}

it('turns an undecodable image into a form error', function (): void {
    $broken = UploadedFile::fake()->createWithContent('broken.png', "\x89PNG\r\n\x1a\n".str_repeat("\0", 64));

    Livewire::test(CreateAnnouncement::class)
        ->fillForm(announcementForm(['image_key' => $broken]))
        ->call('create')
        ->assertHasFormErrors(['image_key']);

    expect(Announcement::query()->count())->toBe(0)
        ->and(Storage::disk('r2')->allFiles())->toBe([]);
});

it('rejects an animated image', function (): void {
    $png = pngBytes(8, 8);
    // An acTL chunk after IHDR marks an APNG.
    $animated = substr($png, 0, 33).pack('N', 8).'acTL'.pack('NN', 2, 0).pack('N', 0).substr($png, 33);

    Livewire::test(CreateAnnouncement::class)
        ->fillForm(announcementForm(['image_key' => UploadedFile::fake()->createWithContent('moving.png', $animated)]))
        ->call('create')
        ->assertHasFormErrors(['image_key']);

    expect(Announcement::query()->count())->toBe(0);
});

it('rejects an image wider than 6000 px before decoding it', function (): void {
    Livewire::test(CreateAnnouncement::class)
        ->fillForm(announcementForm(['image_key' => UploadedFile::fake()->createWithContent('wide.png', pngBytes(6001, 4))]))
        ->call('create')
        ->assertHasFormErrors(['image_key']);

    expect(Announcement::query()->count())->toBe(0);
});
