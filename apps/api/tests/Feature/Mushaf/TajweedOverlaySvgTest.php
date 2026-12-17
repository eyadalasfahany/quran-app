<?php

declare(strict_types=1);

use App\Domains\Mushaf\Exceptions\TqpEncodeException;
use App\Domains\Mushaf\Packs\TajweedOverlaySvg;
use App\Domains\Mushaf\Packs\Tqp\TqpPageScope;

// Synthetic letter pages only (tests/Support/TajweedOverlayFixtures.php).

require_once __DIR__.'/../../Support/TajweedOverlayFixtures.php';

/**
 * Runs the callable and asserts it throws a TqpEncodeException whose message contains the given text.
 */
function tajweedOverlayThrows(Closure $call, string $message): void
{
    try {
        $call();
    } catch (TqpEncodeException $exception) {
        expect($exception->getMessage())->toContain($message);

        return;
    }

    test()->fail('The overlay did not refuse: '.$message);
}

/**
 * The kept pieces of the overlay, as [d, matrix] per path in the output document.
 *
 * @return list<string>
 */
function tajweedOverlayPathData(string $svg): array
{
    $document = new DOMDocument;
    $document->loadXML($svg);

    $data = [];

    foreach ($document->getElementsByTagNameNS('http://www.w3.org/2000/svg', 'path') as $path) {
        $data[] = $path->getAttribute('d');
    }

    return $data;
}

it('keeps only the chosen letter pieces, in document order, with their colours and word keys', function (): void {
    $result = (new TajweedOverlaySvg)->build(tajweedFixtureLetterPage(1), [[0, 1], [2, 0], [3, 2]]);

    expect($result['pieces'])->toBe([
        ['colour' => 1, 'surah' => 1, 'ayah' => 1, 'position' => 1, 'subpaths' => 2],
        ['colour' => 0, 'surah' => 1, 'ayah' => 1, 'position' => 2, 'subpaths' => 1],
        ['colour' => 2, 'surah' => 2, 'ayah' => 255, 'position' => 3, 'subpaths' => 1],
    ]);
});

it('removes every other path, the ayah markers group and the not-chosen letter pieces', function (): void {
    $result = (new TajweedOverlaySvg)->build(tajweedFixtureLetterPage(1), [[1, 0]]);

    expect(tajweedOverlayPathData($result['svg']))->toBe(['M 70 70 L 80 80']);
    expect($result['svg'])->not->toContain('ayah_markers')
        ->and($result['svg'])->not->toContain('M 2 2')
        ->and($result['svg'])->not->toContain('M 4 4')
        ->and($result['svg'])->not->toContain('M 0 0');
});

it('moves the root group children into g#content, under the root transform', function (): void {
    $result = (new TajweedOverlaySvg)->build(tajweedFixtureLetterPage(1), [[0, 1]]);

    $document = new DOMDocument;
    $document->loadXML($result['svg']);
    $root = $document->documentElement;
    $rootGroup = $root->getElementsByTagNameNS('http://www.w3.org/2000/svg', 'g')->item(0);

    expect($rootGroup->getAttribute('transform'))->toBe('translate(0 0)');

    $content = $rootGroup->getElementsByTagName('g')->item(0);
    expect($content->getAttribute('id'))->toBe('content');
});

it('gives TqpPageScope exactly the kept pieces with their composed matrices', function (): void {
    $result = (new TajweedOverlaySvg)->build(tajweedFixtureLetterPage(2), [[0, 0], [3, 0]]);

    $pieces = (new TqpPageScope)->pieces($result['svg']);

    expect(array_map(fn (array $piece): string => $piece['d'], $pieces))
        ->toBe(['M 10 10 L 20 20 Z M 30 30 L 40 40', 'M 1 1 L 2 2']);

    // The page's viewBox origin is shifted out: the matrix is the root's translate, with the origin added back as a shift.
    foreach ($pieces as $piece) {
        expect($piece['section'])->toBe('content')
            ->and($piece['group'])->toBeNull()
            ->and($piece['m'])->toBe([1.0, 0.0, 0.0, 1.0, 10.5, 20.25]);
    }
});

it('refuses a piece index the page does not have', function (): void {
    tajweedOverlayThrows(fn () => (new TajweedOverlaySvg)->build(tajweedFixtureLetterPage(1), [[4, 0]]), 'has no letter piece 4');
});

it('refuses the same piece twice', function (): void {
    tajweedOverlayThrows(fn () => (new TajweedOverlaySvg)->build(tajweedFixtureLetterPage(1), [[0, 0], [0, 1]]), 'chosen twice');
});

it('refuses a word key that is not surah:ayah:position', function (): void {
    $svg = str_replace('data-word-key="2:255:3"', 'data-word-key="2:255"', tajweedFixtureLetterPage(1));

    tajweedOverlayThrows(fn () => (new TajweedOverlaySvg)->build($svg, [[3, 0]]), 'surah:ayah:position');
});
