<?php

declare(strict_types=1);

use App\Domains\WordMeanings\Data\WordMeaningsImportIssue;
use App\Domains\WordMeanings\Services\WordMeaningsCsvParser;

/**
 * Writes an invented CSV (placeholder text only) to a temporary file and returns its path.
 *
 * @param  list<list<string>>  $rows
 */
function wordMeaningsWriteCsv(array $rows): string
{
    $path = tempnam(sys_get_temp_dir(), 'word-meanings-');
    $handle = fopen((string) $path, 'wb');

    fputcsv($handle, ['surah', 'ayah', 'text', 'words'], ',', '"', '');

    foreach ($rows as $row) {
        fputcsv($handle, $row, ',', '"', '');
    }

    fclose($handle);

    return (string) $path;
}

it('splits a frame line and rebuilds it byte for byte', function (string $word, string $meaning): void {
    $parser = new WordMeaningsCsvParser;
    $line = "\u{FD3F}".$word."\u{FD3E}: ".$meaning;

    $frame = $parser->frame($line);

    expect($frame)->not->toBeNull()
        ->and($frame['word'] ?? null)->toBe($word)
        ->and($frame['meaning'] ?? null)->toBe($meaning)
        ->and("\u{FD3F}".$frame['word']."\u{FD3E}: ".$frame['meaning'])->toBe($line);
})->with([
    'placeholder word and meaning' => ['كلمة', 'معنى تجريبي'],
    'latin placeholder' => ['WORD ONE', 'MEANING ONE'],
    'meaning containing the frame text' => ['كلمة', "نص \u{FD3E}: داخلي"],
]);

it('refuses a line that does not start with the frame, or has no meaning', function (string $line): void {
    expect((new WordMeaningsCsvParser)->frame($line))->toBeNull();
})->with([
    'no leading frame' => ['كلمة: معنى'],
    'no closing frame' => ["\u{FD3F}كلمة معنى"],
    'empty word' => ["\u{FD3F}\u{FD3E}: معنى"],
    'empty meaning' => ["\u{FD3F}كلمة\u{FD3E}: "],
    'colon without space' => ["\u{FD3F}كلمة\u{FD3E}:معنى"],
]);

it('reads each range form', function (string $range, array $expected): void {
    $parser = new WordMeaningsCsvParser;

    expect($parser->range($range, 2, 19))->toBe($expected);
})->with([
    'single word of the row ayah' => ['3', ['start_ayah' => 19, 'start_position' => 3, 'end_ayah' => 19, 'end_position' => 3]],
    'word range of the row ayah' => ['3-5', ['start_ayah' => 19, 'start_position' => 3, 'end_ayah' => 19, 'end_position' => 5]],
    'another ayah of the surah' => ['20:2-3', ['start_ayah' => 20, 'start_position' => 2, 'end_ayah' => 20, 'end_position' => 3]],
    'across two ayahs' => ['19:2 - 20:1', ['start_ayah' => 19, 'start_position' => 2, 'end_ayah' => 20, 'end_position' => 1]],
    'across two ayahs without spaces' => ['19:2-20:1', ['start_ayah' => 19, 'start_position' => 2, 'end_ayah' => 20, 'end_position' => 1]],
]);

it('returns null for a range it cannot read', function (string $range): void {
    expect((new WordMeaningsCsvParser)->range($range, 2, 19))->toBeNull();
})->with(['', 'a-b', '3-', '3:', '3 - 4']);

it('parses a small CSV and keeps entries in source order with ordinals per ayah', function (): void {
    $path = wordMeaningsWriteCsv([
        ['1', '1', "\u{FD3F}كلمة أ\u{FD3E}: معنى أ\n\u{FD3F}كلمة ب\u{FD3E}: معنى ب", "2\n3-4"],
        ['1', '2', "\u{FD3F}كلمة ج\u{FD3E}: معنى ج", '1:4 - 1:5'],
        ['1', '3', '', ''],
    ]);
    $counts = [1 => 5, 2 => 5, 3 => 5];

    $parsed = (new WordMeaningsCsvParser)->parse($path, $counts);
    @unlink($path);

    expect($parsed['issues'])->toBe([])
        ->and($parsed['plan'])->not->toBeNull();

    $entries = $parsed['plan']->entries;
    expect(count($entries))->toBe(3)
        ->and($entries[0]->id)->toBe(1)
        ->and($entries[0]->verseId)->toBe(1)
        ->and($entries[0]->ordinal)->toBe(1)
        ->and($entries[1]->ordinal)->toBe(2)
        ->and($entries[1]->firstPosition)->toBe(3)
        ->and($entries[2]->verseId)->toBe(2)
        ->and($entries[2]->ordinal)->toBe(1)
        ->and($entries[2]->word)->toBe('كلمة ج');
});

it('refuses a line that does not match the frame and reports its line', function (): void {
    $path = wordMeaningsWriteCsv([
        ['1', '1', "\u{FD3F}كلمة أ\u{FD3E}: معنى أ\nبدون إطار", "2\n3"],
    ]);

    $parsed = (new WordMeaningsCsvParser)->parse($path, null);
    @unlink($path);

    expect($parsed['plan'])->toBeNull()
        ->and($parsed['issues'])->toHaveCount(1)
        ->and($parsed['issues'][0]->code)->toBe('frame')
        ->and($parsed['issues'][0]->path)->toBe('row 2, text line 2')
        ->and($parsed['issues'][0]->severity)->toBe(WordMeaningsImportIssue::ERROR);
});

it('refuses text and words with different line counts', function (): void {
    $path = wordMeaningsWriteCsv([
        ['1', '1', "\u{FD3F}كلمة أ\u{FD3E}: معنى أ\n\u{FD3F}كلمة ب\u{FD3E}: معنى ب", '2'],
    ]);

    $parsed = (new WordMeaningsCsvParser)->parse($path, null);
    @unlink($path);

    expect($parsed['plan'])->toBeNull()
        ->and($parsed['issues'][0]->code)->toBe('line_count');
});

it('refuses an unreadable range and a position outside the ayah', function (): void {
    $path = wordMeaningsWriteCsv([
        ['1', '1', "\u{FD3F}كلمة أ\u{FD3E}: معنى أ", 'not-a-range'],
        ['1', '2', "\u{FD3F}كلمة ب\u{FD3E}: معنى ب", '9'],
    ]);

    $parsed = (new WordMeaningsCsvParser)->parse($path, [1 => 4, 2 => 4]);
    @unlink($path);

    expect($parsed['plan'])->toBeNull()
        ->and(array_map(static fn (WordMeaningsImportIssue $issue): string => $issue->code, $parsed['issues']))
        ->toBe(['range_format', 'position_out_of_range']);
});

it('refuses a range that starts after it ends', function (): void {
    $path = wordMeaningsWriteCsv([
        ['1', '1', "\u{FD3F}كلمة أ\u{FD3E}: معنى أ", '3-2'],
        ['1', '1', "\u{FD3F}كلمة ب\u{FD3E}: معنى ب", '1:3 - 1:2'],
    ]);

    $parsed = (new WordMeaningsCsvParser)->parse($path, [1 => 4]);
    @unlink($path);

    expect($parsed['plan'])->toBeNull()
        ->and(array_map(static fn (WordMeaningsImportIssue $issue): string => $issue->code, $parsed['issues']))
        ->toBe(['range_order', 'range_order']);
});

it('refuses an ayah that has no word layouts when counts are given', function (): void {
    $path = wordMeaningsWriteCsv([
        ['1', '1', "\u{FD3F}كلمة أ\u{FD3E}: معنى أ", '1'],
    ]);

    $parsed = (new WordMeaningsCsvParser)->parse($path, []);
    @unlink($path);

    expect($parsed['issues'][0]->code)->toBe('word_layouts_missing');
});

it('parses the committed CSV without a database: 6,236 rows, 11,364 entries, every line rebuilds byte for byte', function (): void {
    $path = __DIR__.'/../../../database/data/word-meanings/muyassar-of-ghareeb-al-quran-1.2.0.csv';
    $parser = new WordMeaningsCsvParser;

    $parsed = $parser->parse($path, null);

    expect($parsed['issues'])->toBe([])
        ->and($parsed['plan'])->not->toBeNull()
        ->and(count($parsed['plan']->entries))->toBe(11364);

    $handle = fopen($path, 'rb');
    fgetcsv($handle, null, ',', '"', '');
    $rows = 0;
    $rebuilt = 0;

    while (($row = fgetcsv($handle, null, ',', '"', '')) !== false) {
        $rows++;

        if ($row === [null] || $row[2] === '') {
            continue;
        }

        foreach (explode("\n", $row[2]) as $line) {
            $frame = $parser->frame($line);

            if ($frame !== null && "\u{FD3F}".$frame['word']."\u{FD3E}: ".$frame['meaning'] === $line) {
                $rebuilt++;
            }
        }
    }

    fclose($handle);

    expect($rows)->toBe(6236)
        ->and($rebuilt)->toBe(11364);
});
