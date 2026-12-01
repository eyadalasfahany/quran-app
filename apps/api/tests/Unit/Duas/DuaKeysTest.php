<?php

declare(strict_types=1);

use App\Domains\Duas\AllowList\DuaKeys;
use App\Domains\Duas\AllowList\QuranSpan;

it('keeps the old key form for a single whole verse', function (): void {
    expect(DuaKeys::quran(new QuranSpan(1, 2, 2)))->toBe('quran:1:2');
});

it('adds the last verse for a range', function (): void {
    expect(DuaKeys::quran(new QuranSpan(2, 3, 5)))->toBe('quran:2:3-5');
});

it('adds the word range when the span has words', function (): void {
    expect(DuaKeys::quran(new QuranSpan(1, 1, 1, 1, 3)))->toBe('quran:1:1:w1-3')
        ->and(DuaKeys::quran(new QuranSpan(1, 1, 2, 2, 4)))->toBe('quran:1:1-2:w2-4');
});

it('gives a distinct key to each span that shares a start verse with another', function (): void {
    $spans = [];

    for ($start = 1; $start <= 12; $start++) {
        $spans[] = new QuranSpan(2, $start, $start);
        $spans[] = new QuranSpan(2, $start, $start + 1);
    }

    $keys = array_map(DuaKeys::quran(...), $spans);

    expect(array_unique($keys))->toHaveCount(count($spans));
});

it('builds the masnun, hisn and hadeethenc keys', function (): void {
    expect(DuaKeys::masnun(7))->toBe('masnun:7')
        ->and(DuaKeys::hisn('12'))->toBe('sunnah-hisn:12')
        ->and(DuaKeys::hadeethenc(42))->toBe('hadeethenc:42');
});
