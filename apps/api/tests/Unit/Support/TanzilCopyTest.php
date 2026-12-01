<?php

declare(strict_types=1);

/*
| The production image is built from apps/api only, so the Tanzil simple text is copied into database/data/quran. The copy
| must stay byte-identical to the monorepo package (non-negotiable 1: Quran text is never altered).
*/

it('keeps the in-app Tanzil texts byte-identical to the quran-text-check package', function (string $file): void {
    $copy = dirname(__DIR__, 3).'/database/data/quran/'.$file;
    $package = dirname(__DIR__, 5).'/packages/quran-text-check/data/'.$file;

    if (! is_file($package)) {
        $this->markTestSkipped('The monorepo package is not present (image build).');
    }

    expect(hash_file('sha256', $copy))->toBe(hash_file('sha256', $package))
        ->and(is_file(dirname($copy).'/TANZIL-LICENSE.md'))->toBeTrue();
})->with(['tanzil-quran-simple-1.1.txt', 'tanzil-quran-uthmani-1.1.txt']);
