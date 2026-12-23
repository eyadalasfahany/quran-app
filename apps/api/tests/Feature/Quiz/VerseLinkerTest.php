<?php

declare(strict_types=1);

use App\Domains\Quiz\Data\QuranVerse;
use App\Domains\Quiz\Services\VerseLinker;
use App\Support\QuranText\SearchTextNormalizer;

/*
| The verse linker (ADR 0140). The verses here are invented placeholder words, not Quran text.
*/

/**
 * @return list<QuranVerse>
 */
function quizLinkVerses(): array
{
    $normalizer = new SearchTextNormalizer;

    return [
        new QuranVerse('1:1', 1, $normalizer->normalize('سين صاد عين')),
        new QuranVerse('1:2', 1, $normalizer->normalize('فاء قاف عين كاف')),
        new QuranVerse('2:1', 2, $normalizer->normalize('فاء قاف كاف لام')),
        new QuranVerse('2:2', 2, $normalizer->normalize('جيم حاء ميم')),
    ];
}

beforeEach(function (): void {
    $this->linker = app(VerseLinker::class);
});

it('links a fragment found in exactly one ayah', function (): void {
    expect($this->linker->link('سؤال {سين صاد} هل؟', null, quizLinkVerses()))->toBe('1:1');
});

it('reads the fragment inside the ornate brackets too', function (): void {
    expect($this->linker->link('سؤال ﴿سين صاد﴾ هل؟', null, quizLinkVerses()))->toBe('1:1');
});

it('matches whole words only', function (): void {
    expect($this->linker->link('سؤال {سين صا}', null, quizLinkVerses()))->toBeNull();
});

it('ignores a fragment of fewer than two words', function (): void {
    expect($this->linker->link('سؤال {سين}', null, quizLinkVerses()))->toBeNull();
});

it('leaves a fragment held by several ayahs unlinked when the link names no surah', function (): void {
    // The two-word fragment «فاء قاف» is in 1:2 and 2:1, and no surah is named, so it is unsure and does not count.
    expect($this->linker->link('سؤال {فاء قاف}', null, quizLinkVerses()))->toBeNull();
});

it('links a fragment held by several ayahs when the link names the surah and one ayah of it holds the fragment', function (): void {
    expect($this->linker->link('سؤال {فاء قاف}', 'https://dorar.net/tafseer/2/5', quizLinkVerses()))->toBe('2:1');
});

it('does not use a surah link from another host', function (): void {
    expect($this->linker->link('سؤال {فاء قاف}', 'https://example.com/tafseer/2/5', quizLinkVerses()))->toBeNull();
});

it('leaves the answer null when the named surah holds the fragment in two ayahs', function (): void {
    $verses = [
        new QuranVerse('2:1', 2, 'سين صاد عين'),
        new QuranVerse('2:2', 2, 'سين صاد ميم'),
        new QuranVerse('1:1', 1, 'سين صاد كاف'),
    ];

    expect($this->linker->link('سؤال {سين صاد}', 'https://dorar.net/tafseer/2', $verses))->toBeNull();
});

it('returns null when two counted fragments point to different ayahs', function (): void {
    expect($this->linker->link('سؤال {سين صاد} و{عين كاف}', null, quizLinkVerses()))->toBeNull();
});

it('returns the one ayah when every counted fragment agrees', function (): void {
    expect($this->linker->link('سؤال {سين صاد} و{سين صاد عين}', null, quizLinkVerses()))->toBe('1:1');
});

it('matches through the search normalisation of the verse text', function (): void {
    $verses = [new QuranVerse('3:1', 3, (new SearchTextNormalizer)->normalize('سَيْنٌ صَادٌ'))];

    expect($this->linker->link('سؤال {سين صاد}', null, $verses))->toBe('3:1');
});

it('returns null for a question without fragments, and when there are no verses', function (): void {
    expect($this->linker->link('سؤال بلا اقتباس', null, quizLinkVerses()))->toBeNull()
        ->and($this->linker->link('سؤال {سين صاد}', null, []))->toBeNull();
});

it('matches everyday spelling to the Uthmani spelling, which leaves out many alefs', function (): void {
    $verses = [new QuranVerse('1:1', 1, 'سين كتب نون'), new QuranVerse('1:2', 1, 'ميم نون واو')];

    expect($this->linker->link('سؤال {سين كتاب نون}', null, $verses))->toBe('1:1');
});

it('stays unsure when two ayahs differ only by an alef', function (): void {
    $verses = [new QuranVerse('1:1', 1, 'سين كتب نون'), new QuranVerse('1:2', 1, 'سين كتاب نون')];

    expect($this->linker->link('سؤال {سين كتاب نون}', null, $verses))->toBeNull();
});

it('reads the surah from the www and http forms of the link', function (string $link): void {
    expect($this->linker->link('سؤال {فاء قاف}', $link, quizLinkVerses()))->toBe('2:1');
})->with(['https://www.dorar.net/tafseer/2/5', 'http://dorar.net/tafseer/2']);
