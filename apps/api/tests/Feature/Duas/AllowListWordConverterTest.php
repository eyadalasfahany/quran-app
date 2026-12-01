<?php

declare(strict_types=1);

use App\Domains\Azkar\Services\QuranWordRunFinder;
use App\Domains\Duas\AllowList\QuranSpan;
use App\Domains\Duas\AllowList\TanzilWordCounts;
use App\Domains\Duas\Exceptions\DuaTextRuleException;
use App\Domains\Duas\Services\AllowListWordConverter;
use App\Support\QuranText\QuranWordMap;
use App\Support\QuranText\SearchTextNormalizer;

/*
| ADR 0105: a span's Tanzil word numbers become the app's word positions. Placeholder words only («تجريبي» = test word,
| not Quran). The Tanzil file and the app word map are fakes written here, so each case states both sides.
*/

/**
 * @param  array<string, string>  $tanzil  "surah:ayah" => Tanzil text (words separated by spaces)
 * @param  array<string, list<string>>  $app  "surah:ayah" => app words
 */
function wordConverter(array $tanzil, array $app): AllowListWordConverter
{
    $path = sys_get_temp_dir().'/duas-word-convert-'.bin2hex(random_bytes(4)).'.txt';
    $lines = [];

    foreach ($tanzil as $key => $text) {
        [$surah, $ayah] = explode(':', $key);
        $lines[] = "{$surah}|{$ayah}|{$text}";
    }

    file_put_contents($path, implode("\n", $lines)."\n");

    $counts = new TanzilWordCounts($path);
    $counts->words(1, 1); // loads the file now, so it can be deleted
    unlink($path);

    $normalizer = new SearchTextNormalizer;
    $words = new QuranWordMap($app);

    return new AllowListWordConverter($counts, new QuranWordRunFinder($words, $normalizer), $words);
}

it('maps a range to the app positions when the app splits words differently', function (): void {
    // Tanzil 1:1 has four words; the app merges the second and third into one position.
    $converter = wordConverter(
        ['1:1' => 'تجريبي١ تجريبي٢ تجريبي٣ تجريبي٤', '1:2' => 'تجريبي٥ تجريبي٦'],
        ['1:1' => ['تجريبي١', 'تجريبي٢ تجريبي٣', 'تجريبي٤'], '1:2' => ['تجريبي٥', 'تجريبي٦']],
    );

    $converted = $converter->convert(new QuranSpan(1, 1, 1, 2, 3));

    expect([$converted->surah, $converted->verseFrom, $converted->verseTo, $converted->wordFrom, $converted->wordTo])
        ->toBe([1, 1, 1, 2, 2]);
});

it('stores whole verses with no word bounds when the run covers every word of the verses', function (): void {
    $converter = wordConverter(
        ['1:1' => 'تجريبي١ تجريبي٢ تجريبي٣'],
        ['1:1' => ['تجريبي١ تجريبي٢', 'تجريبي٣']],
    );

    $converted = $converter->convert(new QuranSpan(1, 1, 1, 1, 3));

    expect($converted->hasWords())->toBeFalse()
        ->and([$converted->verseFrom, $converted->verseTo])->toBe([1, 1]);
});

it('refuses a range with no run in the app text', function (): void {
    $converter = wordConverter(
        ['1:1' => 'تجريبي١ تجريبي٢'],
        ['1:1' => ['تجريبي٩', 'تجريبي٨']],
    );

    expect(fn () => $converter->convert(new QuranSpan(1, 1, 1, 1, 2)))
        ->toThrow(fn (DuaTextRuleException $exception) => expect($exception->ruleCode)->toBe('word_range_unmapped'));
});

it('refuses a range that appears more than once in its verses', function (): void {
    $converter = wordConverter(
        ['1:1' => 'تجريبي١ تجريبي٢ تجريبي١ تجريبي٢'],
        ['1:1' => ['تجريبي١', 'تجريبي٢', 'تجريبي١', 'تجريبي٢']],
    );

    expect(fn () => $converter->convert(new QuranSpan(1, 1, 1, 1, 2)))
        ->toThrow(fn (DuaTextRuleException $exception) => expect($exception->ruleCode)->toBe('word_range_unmapped'));
});

it('refuses a run that sits in a different verse from the span', function (): void {
    // The span's words are in 1:2 of the Tanzil text, but the app text holds them only in 1:1.
    $converter = wordConverter(
        ['1:1' => 'تجريبي١ تجريبي٢', '1:2' => 'تجريبي١ تجريبي٢'],
        ['1:1' => ['تجريبي١', 'تجريبي٢'], '1:2' => ['تجريبي٥', 'تجريبي٦']],
    );

    expect(fn () => $converter->convert(new QuranSpan(1, 2, 2, 1, 2)))
        ->toThrow(fn (DuaTextRuleException $exception) => expect($exception->ruleCode)->toBe('word_range_unmapped'));
});

it('returns a span with no word bounds unchanged', function (): void {
    $converter = wordConverter(['1:1' => 'تجريبي١'], ['1:1' => ['تجريبي١']]);
    $span = new QuranSpan(1, 1, 1);

    expect($converter->convert($span))->toBe($span);
});

it('drops the basmala Tanzil prefixes to verse 1 and shifts the reviewed numbers', function (): void {
    // Tanzil puts 1:1 at the start of 2:1; the app's 2:1 has only the verse's own words.
    $converter = wordConverter(
        ['1:1' => 'افتتاح١ افتتاح٢', '2:1' => 'افتتاح١ افتتاح٢ تجريبي١ تجريبي٢ تجريبي٣', '2:2' => 'تجريبي٤ تجريبي٥'],
        ['1:1' => ['افتتاح١', 'افتتاح٢'], '2:1' => ['تجريبي١', 'تجريبي٢', 'تجريبي٣'], '2:2' => ['تجريبي٤', 'تجريبي٥']],
    );

    $whole = $converter->convert(new QuranSpan(2, 1, 2, 1, 2));
    $part = $converter->convert(new QuranSpan(2, 1, 1, 4, 5));

    expect([$whole->wordFrom, $whole->wordTo])->toBe([null, null])
        ->and([$part->wordFrom, $part->wordTo])->toBe([2, 3]);
});
