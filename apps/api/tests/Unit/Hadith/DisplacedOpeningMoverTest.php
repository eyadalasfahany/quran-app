<?php

declare(strict_types=1);

use App\Domains\Hadith\Import\Records\OpenItiFootnoteMarker;
use App\Domains\Hadith\Import\Records\OpenItiParsedHadith;
use App\Domains\Hadith\Services\DisplacedOpeningMover;

/*
| DisplacedOpeningMover (plan hadith-musnad-ahmad §3; ADR 0112). Fixtures are neutral placeholder words only (سطر، كلمة،
| فقرة، نص); no real hadith, Quran or religious text.
*/

/**
 * @param  list<OpenItiFootnoteMarker>  $footnotes
 */
function displacedHadith(int $index, string $text, array $footnotes = []): OpenItiParsedHadith
{
    return new OpenItiParsedHadith(
        hadithNumber: (string) ($index + 1),
        occurrence: 1,
        numberFirst: null,
        numberLast: null,
        mark: null,
        bookKey: 0,
        chapterKey: null,
        position: $index + 1,
        sourceLine: ($index + 1) * 2,
        textAr: $text,
        footnotes: $footnotes,
    );
}

/**
 * @param  list<string>  $texts
 * @return list<OpenItiParsedHadith>
 */
function displacedHadiths(array $texts): array
{
    return array_map(displacedHadith(...), array_keys($texts), $texts);
}

/**
 * @param  list<OpenItiParsedHadith>  $hadiths
 */
function displacedNonWhitespace(array $hadiths): string
{
    return (string) preg_replace('/\s+/u', '', implode('', array_map(static fn (OpenItiParsedHadith $hadith): string => $hadith->textAr, $hadiths)));
}

it('moves the opening phrase of the next hadith back when its share reaches ten percent', function (): void {
    $hadiths = displacedHadiths(['سطر. كلمة،', 'فقرة.', 'نص.']);

    $result = (new DisplacedOpeningMover)->move($hadiths);

    expect($result->applied)->toBeTrue()
        ->and($result->moved)->toBe(1)
        ->and($result->emptied)->toBe(0)
        ->and($result->hadiths[0]->textAr)->toBe('سطر.')
        ->and($result->hadiths[1]->textAr)->toBe('كلمة، فقرة.')
        ->and($result->hadiths[2]->textAr)->toBe('نص.');
});

it('changes nothing when the most frequent phrase covers less than ten percent', function (): void {
    $texts = array_fill(0, 11, 'نص.');
    $texts[0] = 'سطر. كلمة،';
    $hadiths = displacedHadiths($texts);

    $result = (new DisplacedOpeningMover)->move($hadiths);

    expect($result->applied)->toBeFalse()
        ->and($result->moved)->toBe(0)
        ->and($result->hadiths)->toBe($hadiths);
});

it('changes nothing when no hadith ends with a comma', function (): void {
    $hadiths = displacedHadiths(['نص.', 'فقرة.', 'سطر.']);

    $result = (new DisplacedOpeningMover)->move($hadiths);

    expect($result->applied)->toBeFalse()
        ->and($result->hadiths)->toBe($hadiths);
});

it('skips a hadith whose next text already starts with the phrase', function (): void {
    $hadiths = displacedHadiths(['سطر. كلمة،', 'كلمة، فقرة.', 'نص.']);

    $result = (new DisplacedOpeningMover)->move($hadiths);

    expect($result->moved)->toBe(0)
        ->and($result->hadiths[0]->textAr)->toBe('سطر. كلمة،')
        ->and($result->hadiths[1]->textAr)->toBe('كلمة، فقرة.');
});

it('skips a hadith when a footnote lies inside the phrase', function (): void {
    $footnote = new OpenItiFootnoteMarker(1, 5);
    $hadiths = displacedHadiths(['نص. كلمة،', 'فقرة.', 'سطر.']);
    $hadiths[0] = displacedHadith(0, 'نص. كلمة،', [$footnote]);

    $result = (new DisplacedOpeningMover)->move($hadiths);

    expect($result->moved)->toBe(0)
        ->and($result->hadiths[0]->textAr)->toBe('نص. كلمة،')
        ->and($result->hadiths[1]->textAr)->toBe('فقرة.');
});

it('shifts the footnote offsets of the next hadith by the phrase and its space', function (): void {
    $hadiths = [
        displacedHadith(0, 'سطر. كلمة،'),
        displacedHadith(1, 'فقرة نص.', [new OpenItiFootnoteMarker(1, 2), new OpenItiFootnoteMarker(2, 6)]),
        displacedHadith(2, 'نص.'),
    ];

    $result = (new DisplacedOpeningMover)->move($hadiths);

    expect($result->hadiths[1]->textAr)->toBe('كلمة، فقرة نص.')
        ->and($result->hadiths[1]->footnotes[0]->offset)->toBe(2 + 5 + 1)
        ->and($result->hadiths[1]->footnotes[1]->offset)->toBe(6 + 5 + 1)
        ->and($result->hadiths[1]->footnotes[0]->number)->toBe(1);
});

it('counts a hadith left with an empty text as emptied', function (): void {
    $hadiths = displacedHadiths(['كلمة،', 'فقرة.', 'نص.']);

    $result = (new DisplacedOpeningMover)->move($hadiths);

    expect($result->moved)->toBe(1)
        ->and($result->emptied)->toBe(1)
        ->and($result->hadiths[0]->textAr)->toBe('')
        ->and($result->hadiths[0]->hadithNumber)->toBe('1')
        ->and($result->hadiths[1]->textAr)->toBe('كلمة، فقرة.');
});

it('gives the phrase alone to a next hadith whose text is empty', function (): void {
    $hadiths = displacedHadiths(['سطر. كلمة،', '', 'نص.']);

    $result = (new DisplacedOpeningMover)->move($hadiths);

    expect($result->moved)->toBe(1)
        ->and($result->hadiths[1]->textAr)->toBe('كلمة،')
        ->and($result->hadiths[1]->footnotes)->toBe([]);
});

it('never moves the last hadith', function (): void {
    $hadiths = displacedHadiths(['نص. كلمة،', 'فقرة. كلمة،']);

    $result = (new DisplacedOpeningMover)->move($hadiths);

    expect($result->moved)->toBe(1)
        ->and($result->hadiths[0]->textAr)->toBe('نص.')
        ->and($result->hadiths[1]->textAr)->toBe('كلمة، فقرة. كلمة،');
});

it('keeps the non-whitespace characters in order', function (): void {
    $hadiths = displacedHadiths([
        'سطر. كلمة،',
        "فقرة\nنص. كلمة،",
        'نص،',
        'كلمة، فقرة.',
        'سطر. كلمة،',
        '',
        'نص. كلمة،',
        'فقرة.',
        "سطر\tكلمة،",
        'نص.',
        'كلمة،',
    ]);
    $before = displacedNonWhitespace($hadiths);

    $result = (new DisplacedOpeningMover)->move($hadiths);

    expect($result->moved)->toBeGreaterThan(0)
        ->and(displacedNonWhitespace($result->hadiths))->toBe($before)
        ->and($result->hadiths)->toHaveCount(count($hadiths));
});

it('moves the whole two-word opening, not its last word, when a longer variant is rare', function (): void {
    $texts = [];

    for ($index = 0; $index < 30; $index++) {
        $texts[] = 'نص. كلمة سطر،';
    }

    for ($index = 0; $index < 3; $index++) {
        $texts[] = 'نص. فقرة كلمة سطر،';
    }

    for ($index = 0; $index < 6; $index++) {
        $texts[] = 'فقرة.';
    }

    $texts[] = 'نص.';
    $hadiths = displacedHadiths($texts);

    $result = (new DisplacedOpeningMover)->move($hadiths);

    expect($result->applied)->toBeTrue()
        ->and($result->moved)->toBe(33)
        ->and($result->hadiths[0]->textAr)->toBe('نص.')
        ->and($result->hadiths[1]->textAr)->toBe('كلمة سطر، نص.')
        ->and($result->hadiths[30]->textAr)->toBe('كلمة سطر، نص. فقرة')
        ->and($result->hadiths[33]->textAr)->toBe('كلمة سطر، فقرة.')
        ->and($result->hadiths[38]->textAr)->toBe('فقرة.');

    foreach (array_slice($result->hadiths, 0, -1) as $hadith) {
        expect(rtrim($hadith->textAr))->not->toEndWith('سطر،');
    }
});
