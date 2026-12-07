<?php

declare(strict_types=1);

use App\Domains\Hadith\Exceptions\HadithSourceFormatException;
use App\Domains\Hadith\Services\MusnadSourceMeasurer;

/*
| Counts, numbers and line numbers of the Musnad measurement (plan hadith-musnad-ahmad §3.1, step 1). Placeholder fixtures only.
*/

/**
 * @return list<string>
 */
function musnadMeasureFixtureLines(): array
{
    return [
        '# 1 - FIXTURE text 1 — not a hadith (1)',
        '# * 2 - FIXTURE text 2 — not a hadith (12) [3]',
        '# • 3 ms0001 - FIXTURE text 3 — not a hadith PageV01P494',
        '# (•) 4 - FIXTURE text 4 — not a hadith (*)',
        '# ° 5 - FIXTURE text 5 — not a hadith',
        '# . . / 6 - FIXTURE text 6 — not a hadith',
        '# 7/2 - FIXTURE text 7 — not a hadith',
        '# 8 /1 - FIXTURE text 8 — not a hadith ms0002',
        '# 4743- FIXTURE text 9 — not a hadith (0)',
        '# . . . . . . .',
        '### | FIXTURE heading 1',
        '### || FIXTURE heading 2',
        '### ||| FIXTURE heading 3',
        '### |||| FIXTURE heading 4',
        '### $ FIXTURE heading 5',
        '### FIXTURE heading 6',
        '# FIXTURE 12 - not a head',
        'text line with PageV02P001 and (3) inside',
    ];
}

it('counts every head form, the mark values and the plain heads', function (): void {
    $report = (new MusnadSourceMeasurer)->measure(implode("\n", musnadMeasureFixtureLines()));

    expect($report['heads'])->toBe([
        'total' => 9,
        'plain' => 2,
        'mark' => ['*' => 1, '•' => 1, '°' => 1, '(•)' => 1],
        'dots' => 1,
        'sub' => 2,
        'ms_before_dash' => 1,
    ]);
});

it('reports the numbers, the sub rows and the missing numbers without printing text', function (): void {
    $report = (new MusnadSourceMeasurer)->measure(implode("\n", musnadMeasureFixtureLines()));

    expect($report['lines'])->toBe(18)
        ->and($report['max_number'])->toBe(4743)
        ->and($report['distinct_numbers'])->toBe(9)
        ->and($report['sub_rows'])->toBe(2)
        ->and($report['duplicated'])->toBe([])
        ->and(count($report['missing']))->toBe(MusnadSourceMeasurer::TOTAL_NUMBERS - 9)
        ->and($report['missing'][0])->toBe(9)
        ->and($report['missing'])->not->toContain(1, 4743)
        ->and(json_encode($report, JSON_THROW_ON_ERROR))->not->toContain('FIXTURE');
});

it('lists a duplicated number only among heads without a sub group', function (): void {
    $lines = [
        '# 20 - FIXTURE text a — not a hadith',
        '# 20 - FIXTURE text b — not a hadith',
        '# 21/1 - FIXTURE text c — not a hadith',
        '# 21/2 - FIXTURE text d — not a hadith',
        '# 21 - FIXTURE text e — not a hadith',
    ];

    $report = (new MusnadSourceMeasurer)->measure(implode("\n", $lines));

    expect($report['duplicated'])->toBe([20 => 2])
        ->and($report['sub_rows'])->toBe(2)
        ->and($report['distinct_numbers'])->toBe(2);
});

it('lists a near miss: a # or ### line with a number and a dash in its first 40 characters that is not a head', function (): void {
    $report = (new MusnadSourceMeasurer)->measure(implode("\n", musnadMeasureFixtureLines()));

    expect($report['near_misses'])->toBe([17])
        ->and($report['near_miss_count'])->toBe(1);
});

it('counts the heading kinds', function (): void {
    $report = (new MusnadSourceMeasurer)->measure(implode("\n", musnadMeasureFixtureLines()));

    expect($report['headings'])->toBe([
        'single_bar' => 1,
        'double_bar' => 1,
        'triple_bar' => 1,
        'quad_bar' => 1,
        'dollar' => 1,
        'other' => 1,
    ]);
});

it('counts the markers: page, ms, footnote numbers, star note, bracket numbers and dot rows', function (): void {
    $report = (new MusnadSourceMeasurer)->measure(implode("\n", musnadMeasureFixtureLines()));
    $markers = $report['markers'];

    expect($markers['page_v'])->toBe(2)
        ->and($markers['ms'])->toBe(2)
        ->and($markers['footnote'][1])->toBe(1)
        ->and($markers['footnote'][3])->toBe(1)
        ->and(array_sum($markers['footnote']))->toBe(2)
        ->and($markers['over_10'])->toBe(1)
        ->and($markers['zero'])->toBe(1)
        ->and($markers['star_note'])->toBe(1)
        ->and($markers['bracket_number'])->toBe(1)
        ->and($markers['dot_rows'])->toBe(1);
});

it('does not count a trailing newline as a line', function (): void {
    $lines = ['# 1 - FIXTURE text 1 — not a hadith', '# 2 - FIXTURE text 2 — not a hadith'];

    $report = (new MusnadSourceMeasurer)->measure(implode("\n", $lines)."\n");

    expect($report['lines'])->toBe(2)
        ->and($report['heads']['total'])->toBe(2);
});

it('measures empty input as empty', function (): void {
    $report = (new MusnadSourceMeasurer)->measure('');

    expect($report['lines'])->toBe(0)
        ->and($report['heads']['total'])->toBe(0)
        ->and($report['max_number'])->toBe(0);
});

it('refuses bytes that are not UTF-8', function (): void {
    (new MusnadSourceMeasurer)->measure("# 1 - \xC3\x28");
})->throws(HadithSourceFormatException::class);
