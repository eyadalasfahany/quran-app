<?php

declare(strict_types=1);

use App\Domains\Content\Enums\TaybahTimingKind;
use App\Domains\Content\Timings\TaybahRiwayahTimingFile;
use App\Domains\Content\Timings\TaybahTimingFile;
use App\Domains\Content\Timings\TaybahTimingFileException;
use App\Domains\Content\Timings\TaybahTimingFileReader;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

uses(TestCase::class);

/*
| The reader's two formats (ADR 0060 format 1, ADR 0124 format 2). Placeholder numbers and paths only.
*/
function readerFormatPath(): string
{
    return storage_path('framework/testing/reader-format/001.json');
}

/**
 * @param  array<string, mixed>  $document
 */
function readerFormatRead(array $document, TaybahTimingKind $kind = TaybahTimingKind::Itqan, string $key = '21'): TaybahTimingFile|TaybahRiwayahTimingFile
{
    File::ensureDirectoryExists(dirname(readerFormatPath()));
    file_put_contents(readerFormatPath(), json_encode($document, JSON_THROW_ON_ERROR));

    return app(TaybahTimingFileReader::class)->read(readerFormatPath(), $kind, $key, 1);
}

/**
 * @return array<string, mixed>
 */
function readerFormat2Document(): array
{
    return [
        'format' => 2,
        'kind' => 'itqan',
        'recitation_key' => '21',
        'riwayah_key' => 'warsh',
        'chapter_id' => 1,
        'audio' => ['url' => 'https://audio.example.test/fixture/1.mp3', 'bytes' => 1024, 'sha256' => str_repeat('a', 64), 'measured_duration_ms' => 2000],
        'source' => 'aligner',
        'tool_version' => 'riwayah-test/1',
        'models' => null,
        'original_first_start_ms' => null,
        'ayahs' => [
            ['ayah' => 0, 'start_ms' => 0, 'end_ms' => 1000, 'segments' => [[1, 0, 500], [2, 500, 1000]]],
            ['ayah' => 1, 'start_ms' => 1000, 'end_ms' => 2000, 'segments' => null],
        ],
    ];
}

afterEach(function (): void {
    File::deleteDirectory(storage_path('framework/testing/reader-format'));
});

it('reads a format 2 file into the riwayah DTO with its fields and ayah rows', function (): void {
    $file = readerFormatRead(readerFormat2Document());

    expect($file)->toBeInstanceOf(TaybahRiwayahTimingFile::class)
        ->and($file->riwayahKey)->toBe('warsh')
        ->and($file->recitationKey)->toBe('21')
        ->and($file->chapterId)->toBe(1)
        ->and($file->audioUrl)->toBe('https://audio.example.test/fixture/1.mp3')
        ->and($file->audioBytes)->toBe(1024)
        ->and($file->measuredDurationMs)->toBe(2000)
        ->and($file->ayahs)->toHaveCount(2)
        ->and($file->ayahs[0]->ayah)->toBe(0)
        ->and($file->ayahs[0]->segments)->toBe([[1, 0, 500], [2, 500, 1000]])
        ->and($file->ayahs[1]->segments)->toBeNull();
});

it('ignores verse_key and verse_id in a format 2 row', function (): void {
    $document = readerFormat2Document();
    $document['ayahs'][1]['verse_key'] = '1:1';
    $document['ayahs'][1]['verse_id'] = 1;

    expect(readerFormatRead($document))->toBeInstanceOf(TaybahRiwayahTimingFile::class);
});

it('refuses a format 2 file with a wrong kind, recitation key, chapter or missing riwayah', function (string $case, string $reason): void {
    $document = readerFormat2Document();

    if ($case === 'kind') {
        $document['kind'] = 'qf';
    } elseif ($case === 'recitation key') {
        $document['recitation_key'] = '22';
    } elseif ($case === 'chapter') {
        $document['chapter_id'] = 2;
    } else {
        unset($document['riwayah_key']);
    }

    expect(fn () => readerFormatRead($document))->toThrow(TaybahTimingFileException::class, $reason);
})->with([
    'kind' => ['kind', 'kind differs from the folder'],
    'recitation key' => ['recitation key', 'recitation_key differs from the folder'],
    'chapter' => ['chapter', 'chapter_id differs from the file name'],
    'riwayah' => ['riwayah', 'missing riwayah_key'],
]);

it('refuses a format 2 row without ayah', function (): void {
    $document = readerFormat2Document();
    unset($document['ayahs'][1]['ayah']);

    expect(fn () => readerFormatRead($document))->toThrow(TaybahTimingFileException::class, 'missing ayah');
});

it('refuses format 2 for a kind other than itqan', function (): void {
    expect(fn () => readerFormatRead(readerFormat2Document(), TaybahTimingKind::Qf, '21'))
        ->toThrow(TaybahTimingFileException::class, 'kind differs from the folder');
});

it('refuses a format number other than 1 or 2', function (): void {
    $document = readerFormat2Document();
    $document['format'] = 3;

    expect(fn () => readerFormatRead($document))->toThrow(TaybahTimingFileException::class, 'unsupported format');
});

it('still reads a format 1 file into the Hafs DTO', function (): void {
    $document = readerFormat2Document();
    unset($document['riwayah_key']);
    $document['format'] = 1;
    $document['source'] = 'itqan_published';
    $document['ayahs'] = [['verse_key' => '1:1', 'verse_id' => 1, 'start_ms' => 0, 'end_ms' => 2000, 'segments' => null]];

    $file = readerFormatRead($document);

    expect($file)->toBeInstanceOf(TaybahTimingFile::class)
        ->and($file->ayahs[0]->verseKey)->toBe('1:1');
});
