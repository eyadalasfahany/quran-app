<?php

declare(strict_types=1);

use App\Domains\Azkar\Services\QuranSegmenter;
use App\Domains\Duas\AllowList\HisnMarkup;
use App\Domains\Duas\Exceptions\DuaTextRuleException;

it('moves an instruction span out of the text into its own value', function (): void {
    $converted = HisnMarkup::transform('FIXTURE a<span class="hisn_arabic_instructions">FIXTURE instruction</span>FIXTURE b');

    expect($converted)->toBe(['text' => 'FIXTURE aFIXTURE b', 'instruction' => 'FIXTURE instruction']);
});

it('turns each line break tag into a newline', function (): void {
    expect(HisnMarkup::transform('FIXTURE A<br>FIXTURE B<br/>FIXTURE C')['text'])->toBe("FIXTURE A\nFIXTURE B\nFIXTURE C");
});

it('turns paragraphs into a break and trims the breaks at both edges', function (): void {
    expect(HisnMarkup::transform('<p>FIXTURE A</p><p>FIXTURE B</p>')['text'])->toBe("FIXTURE A\n\nFIXTURE B");
});

it('keeps text without markup byte for byte', function (): void {
    $text = "FIXTURE  double  space\u{200F} and a line\nbreak";

    expect(HisnMarkup::transform($text))->toBe(['text' => $text, 'instruction' => null]);
});

it('fails on any other tag', function (string $raw): void {
    HisnMarkup::transform($raw);
})->with([
    'bold' => ['FIXTURE <b>x</b>'],
    'self-closing break with a space' => ['FIXTURE<br />FIXTURE'],
    'paragraph with a class' => ['<p class="x">FIXTURE</p>'],
    'tag inside an instruction' => ['<span class="hisn_arabic_instructions">FIXTURE <i>x</i></span>'],
])->throws(DuaTextRuleException::class, 'markup_unknown');

it('turns hisn brace quotes into Quran quote marks and leaves the rest of the text as received', function (): void {
    $open = QuranSegmenter::OPEN;
    $close = QuranSegmenter::CLOSE;

    expect(HisnMarkup::transform('FIXTURE {أ * ب} FIXTURE')['text'])->toBe("FIXTURE {$open}أ * ب{$close} FIXTURE");
});
