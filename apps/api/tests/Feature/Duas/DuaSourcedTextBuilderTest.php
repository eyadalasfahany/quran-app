<?php

declare(strict_types=1);

require_once __DIR__.'/../../Support/DuasV2Fixture.php';

use App\Domains\Azkar\Services\QuranSegmenter;
use App\Domains\Azkar\Services\QuranSpanMatcher;
use App\Domains\Duas\AllowList\QuranSpan;
use App\Domains\Duas\Exceptions\DuaTextRuleException;
use App\Domains\Duas\Services\DuaSourcedTextBuilder;

beforeEach(function (): void {
    duasV2Matcher();
});

it('stores plain masnun text byte for byte with no segments', function (): void {
    $raw = "FIXTURE\u{200F}  text";
    $built = app(DuaSourcedTextBuilder::class)->build($raw, false, app(QuranSpanMatcher::class));

    expect($built)->toBe(['text_ar_raw' => $raw, 'text_ar' => $raw, 'instruction_ar' => null, 'similar_quotes' => 0, 'segments' => []]);
});

it('turns a resolved quote into a quran segment and keeps no quote text', function (): void {
    $open = QuranSegmenter::OPEN;
    $close = QuranSegmenter::CLOSE;
    $built = app(DuaSourcedTextBuilder::class)->build("FIXTURE a {$open}نص قرآني تجريبي أ{$close} FIXTURE b", false, app(QuranSpanMatcher::class));

    expect($built['text_ar_raw'])->toBe("FIXTURE a {$open}{$close} FIXTURE b")
        ->and($built['text_ar'])->toBe($built['text_ar_raw'])
        ->and($built['segments'])->toBe([
            ['position' => 1, 'kind' => 'text', 'text_ar' => 'FIXTURE a ', 'quran_surah' => null, 'quran_verse_from' => null, 'quran_verse_to' => null, 'word_from' => null, 'word_to' => null],
            ['position' => 2, 'kind' => 'quran', 'text_ar' => null, 'quran_surah' => 1, 'quran_verse_from' => 1, 'quran_verse_to' => null, 'word_from' => null, 'word_to' => null],
            ['position' => 3, 'kind' => 'text', 'text_ar' => ' FIXTURE b', 'quran_surah' => null, 'quran_verse_from' => null, 'quran_verse_to' => null, 'word_from' => null, 'word_to' => null],
        ]);
});

it('refuses a quote that does not resolve to one verse range', function (): void {
    $open = QuranSegmenter::OPEN;
    $close = QuranSegmenter::CLOSE;

    app(DuaSourcedTextBuilder::class)->build("{$open}نص غير موجود{$close}", false, app(QuranSpanMatcher::class));
})->throws(DuaTextRuleException::class, 'quote_unresolved');

it('refuses a quote when no matcher is available', function (): void {
    $open = QuranSegmenter::OPEN;
    $close = QuranSegmenter::CLOSE;

    app(DuaSourcedTextBuilder::class)->build("{$open}نص قرآني تجريبي أ{$close}", false, null);
})->throws(DuaTextRuleException::class, 'quote_unresolved');

it('refuses an unclosed quote', function (): void {
    app(DuaSourcedTextBuilder::class)->build(QuranSegmenter::OPEN.'FIXTURE', false, app(QuranSpanMatcher::class));
})->throws(DuaTextRuleException::class, 'quote_unbalanced');

it('converts hisn markup and moves the instruction out', function (): void {
    $built = app(DuaSourcedTextBuilder::class)->build('FIXTURE A<br>FIXTURE B<span class="hisn_arabic_instructions">FIXTURE note</span>', true, null);

    expect($built['text_ar_raw'])->toBe('FIXTURE A<br>FIXTURE B<span class="hisn_arabic_instructions">FIXTURE note</span>')
        ->and($built['text_ar'])->toBe("FIXTURE A\nFIXTURE B")
        ->and($built['instruction_ar'])->toBe('FIXTURE note');
});

it('uses reviewed quote spans with word ranges instead of the matcher', function (): void {
    $open = QuranSegmenter::OPEN;
    $close = QuranSegmenter::CLOSE;
    $span = new QuranSpan(43, 13, 14, 12, 4);
    $built = app(DuaSourcedTextBuilder::class)->build("FIXTURE {$open}نص غير موجود{$close}", false, null, [$span]);

    expect($built['segments'][1])->toBe(['position' => 2, 'kind' => 'quran', 'text_ar' => null, 'quran_surah' => 43, 'quran_verse_from' => 13, 'quran_verse_to' => 14, 'word_from' => 12, 'word_to' => 4])
        ->and($built['similar_quotes'])->toBe(0);
});

it('refuses reviewed quote spans that do not match the number of quotes', function (): void {
    $open = QuranSegmenter::OPEN;
    $close = QuranSegmenter::CLOSE;
    $span = new QuranSpan(1, 1, 1);

    app(DuaSourcedTextBuilder::class)->build("{$open}أ{$close} {$open}ب{$close}", false, null, [$span]);
})->throws(DuaTextRuleException::class, 'quote_spans_count');
