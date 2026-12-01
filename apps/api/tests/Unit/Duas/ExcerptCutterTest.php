<?php

declare(strict_types=1);

use App\Domains\Duas\AllowList\Excerpt;
use App\Domains\Duas\AllowList\ExcerptCutter;
use App\Domains\Duas\Exceptions\DuasAllowListException;

function duasV2TestExcerpt(array $segments, ?string $joiner, string $sha256 = ''): Excerpt
{
    return new Excerpt($segments, $joiner, $sha256, 'closed-list-v1');
}

it('cuts by code point, not by byte', function (): void {
    $text = 'ab'.'تجر'.'cd';

    expect(ExcerptCutter::cut($text, duasV2TestExcerpt([[2, 5]], null)))->toBe('تجر')
        ->and(substr($text, 2, 3))->not->toBe('تجر');
});

it('treats the end offset as exclusive', function (): void {
    expect(ExcerptCutter::cut('abcd', duasV2TestExcerpt([[0, 2]], null)))->toBe('ab');
});

it('joins runs with the joiner in text() and with NUL in hash()', function (): void {
    $runs = ['r1', 'r2'];

    expect(ExcerptCutter::hash($runs))->toBe(hash('sha256', "r1\0r2"))
        ->and(ExcerptCutter::text($runs, ', '))->toBe('r1, r2');
});

it('hashes a single run without a joiner as that run', function (): void {
    expect(ExcerptCutter::hash(['r1']))->toBe(hash('sha256', 'r1'));
});

it('rejects out-of-bounds, empty, overlapping and unordered segments', function (array $segments): void {
    ExcerptCutter::runs('abcd', duasV2TestExcerpt($segments, null));
})->throws(DuasAllowListException::class)->with([
    'out of bounds' => [[[0, 5]]],
    'empty' => [[[2, 2]]],
    'overlapping' => [[[0, 3], [2, 4]]],
    'unordered' => [[[2, 4], [0, 1]]],
    'no segments' => [[]],
]);

it('accepts the hisn shape and the HadeethEnc shape and gives equal objects for the same run', function (): void {
    $hisn = Excerpt::fromArray(['char_from' => 1, 'char_to' => 3, 'excerpt_sha256' => 'x', 'edge_trim' => 'closed-list-v1', 'word_from' => 1, 'word_to' => 2]);
    $hadeethEnc = Excerpt::fromArray(['segments' => [['char_from' => 1, 'char_to' => 3]], 'joiner' => null, 'excerpt_sha256' => 'x', 'edge_trim' => 'closed-list-v1']);

    expect($hisn)->toEqual($hadeethEnc)
        ->and($hisn->segments)->toBe([[1, 3]]);
});

it('rejects an unknown excerpt shape', function (): void {
    Excerpt::fromArray(['excerpt_sha256' => 'x', 'edge_trim' => 'closed-list-v1']);
})->throws(DuasAllowListException::class);
