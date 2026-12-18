<?php

declare(strict_types=1);

use App\Domains\Content\Enums\PermissionStatus;
use App\Domains\Content\Models\ContentSource;
use App\Domains\Content\Models\Mushaf;
use App\Domains\Content\Models\WordLayout;
use App\Domains\Content\Models\WordMeaning;
use App\Domains\WordMeanings\Data\ImportReport;
use App\Domains\WordMeanings\Services\WordMeaningsImporter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;

uses(RefreshDatabase::class);

function wordMeaningsFixturePath(): string
{
    return base_path('tests/Fixtures/word-meanings/word-meanings-fixture.csv');
}

/**
 * Word layouts for the timing mushaf: ayah 1 has 4 words, ayah 2 has 3 (invented counts, verse ids 1 and 2).
 */
function wordMeaningsSeedWordLayouts(): void
{
    Mushaf::factory()->create(['id' => (int) config('quran.recitation_timings.word_count_mushaf_id')]);

    $wordId = 1;

    foreach ([1 => 4, 2 => 3] as $verseId => $words) {
        for ($position = 1; $position <= $words; $position++) {
            WordLayout::factory()->create([
                'mushaf_id' => (int) config('quran.recitation_timings.word_count_mushaf_id'),
                'word_id' => $wordId,
                'verse_id' => $verseId,
                'position_in_verse' => $position,
                'char_type' => 'word',
            ]);
            $wordId++;
        }
    }
}

/**
 * @param  list<list<string>>  $rows
 */
function wordMeaningsWriteTempCsv(array $rows): string
{
    $path = tempnam(sys_get_temp_dir(), 'word-meanings-feature-');
    $handle = fopen((string) $path, 'wb');

    fputcsv($handle, ['surah', 'ayah', 'text', 'words'], ',', '"', '');

    foreach ($rows as $row) {
        fputcsv($handle, $row, ',', '"', '');
    }

    fclose($handle);

    return (string) $path;
}

it('creates the granted source the import references', function (): void {
    $source = ContentSource::query()->where('code', 'itqan-muyassar-gharib')->first();

    expect($source)->not->toBeNull()
        ->and($source->permission_status)->toBe(PermissionStatus::Granted)
        ->and($source->licence_url)->toBe('https://creativecommons.org/licenses/by-nc-nd/4.0/');
});

it('imports the fixture with ordinals per ayah and entries that cross ayahs', function (): void {
    Bus::fake();
    wordMeaningsSeedWordLayouts();

    $report = app(WordMeaningsImporter::class)->run(wordMeaningsFixturePath(), deferPack: true);

    expect($report->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and($report->content['entries'] ?? null)->toBe(4);

    $resourceId = $report->content['resource_id'] ?? null;
    expect($resourceId)->toBeInt();

    $rows = WordMeaning::query()->where('resource_id', $resourceId)->orderBy('id')->get();

    expect($rows)->toHaveCount(4)
        ->and($rows->pluck('verse_id')->all())->toBe([1, 1, 1, 2])
        ->and($rows->pluck('ordinal')->all())->toBe([1, 2, 3, 1])
        ->and($rows->pluck('first_position')->all())->toBe([2, 3, 4, 1])
        ->and($rows->pluck('last_position')->all())->toBe([2, 4, 1, 1])
        ->and($rows[2]->first_verse_id)->toBe(1)
        ->and($rows[2]->last_verse_id)->toBe(2);
});

it('keeps the resource version when the file and parser version are unchanged', function (): void {
    Bus::fake();
    wordMeaningsSeedWordLayouts();

    $first = app(WordMeaningsImporter::class)->run(wordMeaningsFixturePath(), deferPack: true);
    $second = app(WordMeaningsImporter::class)->run(wordMeaningsFixturePath(), deferPack: true);

    expect($first->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and($second->status)->toBe(ImportReport::STATUS_UNCHANGED)
        ->and($second->content['version'] ?? null)->toBe($first->content['version_after'] ?? null);
});

it('refuses the import and writes no rows when a line does not match the frame', function (): void {
    wordMeaningsSeedWordLayouts();
    $path = wordMeaningsWriteTempCsv([
        ['1', '1', "\u{FD3F}كلمة أ\u{FD3E}: معنى أ\nسطر بلا إطار", "2\n3"],
    ]);

    $report = app(WordMeaningsImporter::class)->run($path, deferPack: true);
    @unlink($path);

    expect($report->status)->toBe(ImportReport::STATUS_INVALID)
        ->and($report->content['issues'][0]['code'] ?? null)->toBe('frame')
        ->and($report->content['issues'][0]['path'] ?? null)->toBe('row 2, text line 2')
        ->and(WordMeaning::query()->count())->toBe(0);
});

it('refuses a position beyond the ayah word count from the word layouts', function (): void {
    wordMeaningsSeedWordLayouts();
    $path = wordMeaningsWriteTempCsv([
        ['1', '2', "\u{FD3F}كلمة أ\u{FD3E}: معنى أ", '4'],
    ]);

    $report = app(WordMeaningsImporter::class)->run($path, deferPack: true);
    @unlink($path);

    expect($report->status)->toBe(ImportReport::STATUS_INVALID)
        ->and($report->content['issues'][0]['code'] ?? null)->toBe('position_out_of_range');
});

it('refuses the committed CSV while the mirror has no word layouts, and writes nothing', function (): void {
    Bus::fake();

    $report = app(WordMeaningsImporter::class)->run(null, deferPack: true);

    expect($report->status)->toBe(ImportReport::STATUS_INVALID)
        ->and($report->content['issues'][0]['code'] ?? null)->toBe('word_layouts_missing')
        ->and(WordMeaning::query()->count())->toBe(0);

    $this->artisan('word-meanings:import', ['--defer-pack' => true])->assertFailed();
});
