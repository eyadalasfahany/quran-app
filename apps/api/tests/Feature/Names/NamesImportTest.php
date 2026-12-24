<?php

declare(strict_types=1);

use App\Domains\Content\Models\ContentSource;
use App\Domains\Content\Models\Name;
use App\Domains\Content\Models\NamesList;
use App\Domains\Content\Models\NamesNote;
use App\Domains\Content\Models\NamesVerse;
use App\Domains\Names\Data\ImportReport;
use App\Domains\Names\Services\NamesImporter;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

function grantNamesSource(): void
{
    ContentSource::query()
        ->where('code', 'names-tirmidhi')
        ->update(['permission_status' => 'granted']);
}

/** @param  list<array<string, mixed>>  $notes */
function namesFixturePath(array $notes = []): string
{
    $directory = storage_path('framework/testing/names-import');

    if (! is_dir($directory)) {
        mkdir($directory, 0777, true);
    }

    $path = $directory.DIRECTORY_SEPARATOR.'tirmidhi-fixture.json';

    $names = [];

    for ($position = 1; $position <= 99; $position++) {
        $names[] = [
            'position' => $position,
            'name_slug' => 'fixture-name-'.str_pad((string) $position, 2, '0', STR_PAD_LEFT),
            'name_ar' => '[الاسم] FIXTURE name '.$position.' — not a name',
        ];
    }

    $payload = [
        'schema_version' => 1,
        'list_slug' => 'tirmidhi',
        'source_version' => 'fixture-1',
        'list' => [
            'title_ar' => '[عنوان القائمة — نص تجريبي]',
            'source_label_ar' => '[القائمة: … — نص تجريبي]',
            'attribution_ar' => null,
            'attribution_en' => null,
            'edition_reference' => 'fixture edition reference',
        ],
        'names' => $names,
        'notes' => $notes,
    ];

    file_put_contents($path, json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));

    return $path;
}

it('refuses names:import while the content source is pending', function (): void {
    ContentSource::query()->where('code', 'names-tirmidhi')->update(['permission_status' => 'pending']);
    $report = app(NamesImporter::class)->run(namesFixturePath());

    expect($report->status)->toBe(ImportReport::STATUS_REFUSED);
});

it('imports a granted fixture file with placeholder names only', function (): void {
    grantNamesSource();

    $path = namesFixturePath();
    $report = app(NamesImporter::class)->run($path);

    expect($report->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and($report->content['names'] ?? null)->toBe(99);

    $resourceId = $report->content['resource_id'] ?? null;
    expect($resourceId)->toBeInt();

    expect(NamesList::query()->where('resource_id', $resourceId)->count())->toBe(1)
        ->and(Name::query()->where('resource_id', $resourceId)->count())->toBe(99)
        ->and(NamesVerse::query()->where('resource_id', $resourceId)->count())->toBe(0);

    $sample = Name::query()->where('resource_id', $resourceId)->orderBy('position')->value('name_ar');
    expect($sample)->toContain('FIXTURE')
        ->and($sample)->toContain('not a name');
});

it('imports the committed tirmidhi file: 99 names cut from hadith 3507', function (): void {
    $report = app(NamesImporter::class)->run(database_path('data/names/tirmidhi.json'));

    expect($report->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and($report->content['names'] ?? null)->toBe(99);

    $names = Name::query()->where('resource_id', $report->content['resource_id'])->orderBy('position')->pluck('name_ar');
    expect($names->unique()->count())->toBe(99);
});

it('refuses the artisan command when the source is pending', function (): void {
    ContentSource::query()->where('code', 'names-tirmidhi')->update(['permission_status' => 'pending']);
    $this->artisan('names:import', ['path' => namesFixturePath()])
        ->assertFailed();
});

it('accepts dry-run on a granted fixture without writing rows', function (): void {
    grantNamesSource();

    $path = namesFixturePath();

    $this->artisan('names:import', ['path' => $path, '--dry-run' => true])
        ->assertSuccessful();

    expect(Name::query()->count())->toBe(0);
});

/** @return array<string, mixed> */
function meaningNote(string $slug = 'fixture-name-01', string $status = 'reviewed'): array
{
    return [
        'name_slug' => $slug,
        'kind' => 'meaning',
        'text_ar' => "FIXTURE paragraph one\nparagraph two ",
        'source_type' => 'book',
        'source_name' => 'FIXTURE book',
        'source_reference' => null,
        'source_url' => 'https://example.invalid/book',
        'review_status' => $status,
    ];
}

it('imports a reviewed explanation byte for byte', function (): void {
    grantNamesSource();

    $report = app(NamesImporter::class)->run(namesFixturePath([meaningNote()]));

    expect($report->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and($report->content['notes'] ?? null)->toBe(1);

    $note = NamesNote::query()->where('resource_id', $report->content['resource_id'])->sole();
    expect($note->getAttribute('text_ar'))->toBe("FIXTURE paragraph one\nparagraph two ")
        ->and($note->getAttribute('kind'))->toBe('meaning')
        ->and($note->getAttribute('source_name'))->toBe('FIXTURE book');
});

it('refuses an explanation that is not reviewed, repeated or for an unknown name', function (array $notes): void {
    grantNamesSource();

    $report = app(NamesImporter::class)->run(namesFixturePath($notes));

    expect($report->status)->toBe(ImportReport::STATUS_INVALID)
        ->and(NamesNote::query()->count())->toBe(0);
})->with([
    'pending' => [[meaningNote(status: 'pending')]],
    'repeated' => [[meaningNote(), meaningNote()]],
    'unknown name' => [[meaningNote('not-a-name')]],
]);

it('ships only the al-Khattabi explanations that were approved', function (): void {
    $read = static fn (string $file): array => json_decode((string) file_get_contents(database_path('data/names/'.$file)), true, 512, JSON_THROW_ON_ERROR);
    $cut = array_column($read('khattabi.json')['meanings'], null, 'name_slug');
    $approved = $read('khattabi-reviewed.json');
    $shipped = array_column($read('tirmidhi.json')['notes'] ?? [], 'text_ar', 'name_slug');

    expect($cut)->toHaveCount(99)
        ->and(array_keys($shipped))->toEqualCanonicalizing(array_keys($approved));

    foreach ($cut as $slug => $meaning) {
        expect(hash('sha256', $meaning['text_ar']))->toBe($meaning['sha256']);

        if (isset($shipped[$slug])) {
            expect(hash('sha256', $shipped[$slug]))->toBe($approved[$slug]);
        }
    }
});
