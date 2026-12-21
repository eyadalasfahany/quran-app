<?php

declare(strict_types=1);

use App\Support\QuranText\RiwayahAyahs;
use Tests\TestCase;

require_once __DIR__.'/../../Support/RiwayahTestFixtures.php';

uses(TestCase::class);

beforeEach(function (): void {
    riwayahTestStandardNumbers();
});

afterEach(function (): void {
    riwayahTestCleanup();
});

it('supports the three riwayat with counts and not hafs, al-Duri or an unknown key', function (): void {
    expect(RiwayahAyahs::supports('shubah'))->toBeTrue()
        ->and(RiwayahAyahs::supports('warsh'))->toBeTrue()
        ->and(RiwayahAyahs::supports('qalun'))->toBeTrue()
        ->and(RiwayahAyahs::supports('hafs'))->toBeFalse()
        ->and(RiwayahAyahs::supports('duri'))->toBeFalse()
        ->and(RiwayahAyahs::supports('x'))->toBeFalse();
});

it('starts a riwayah with ayah 0 only where its first ayah is 0', function (): void {
    expect(RiwayahAyahs::ayahsFor('warsh', 1))->toBe([0, 1, 2, 3, 4, 5, 6, 7])
        ->and(RiwayahAyahs::ayahsFor('qalun', 1))->toBe([0, 1, 2, 3, 4, 5, 6, 7])
        ->and(RiwayahAyahs::ayahsFor('shubah', 1))->toBe([1, 2, 3, 4, 5, 6, 7])
        ->and(RiwayahAyahs::ayahsFor('warsh', 2))->toBe([1, 2, 3]);
});

it('counts numbered ayahs without ayah 0 and sums them per riwayah', function (): void {
    expect(RiwayahAyahs::chapterCount('warsh', 1))->toBe(7)
        ->and(RiwayahAyahs::chapterCount('shubah', 1))->toBe(7)
        ->and(RiwayahAyahs::total('shubah'))->toBe(7 + 3 + 3 + 4)
        ->and(RiwayahAyahs::total('qalun'))->toBe(7 + 3 + 3 + 4);
});

it('returns the word count of an ayah, ayah 0 included', function (): void {
    expect(RiwayahAyahs::wordCount('warsh', 1, 0))->toBe(4)
        ->and(RiwayahAyahs::wordCount('warsh', 1, 1))->toBe(2)
        ->and(RiwayahAyahs::wordCount('shubah', 112, 4))->toBe(2);
});

it('refuses an unknown riwayah, chapter or ayah', function (): void {
    expect(fn () => RiwayahAyahs::ayahsFor('duri', 1))->toThrow(InvalidArgumentException::class)
        ->and(fn () => RiwayahAyahs::ayahsFor('shubah', 3))->toThrow(InvalidArgumentException::class)
        ->and(fn () => RiwayahAyahs::wordCount('shubah', 1, 0))->toThrow(InvalidArgumentException::class)
        ->and(fn () => RiwayahAyahs::wordCount('shubah', 1, 8))->toThrow(InvalidArgumentException::class);
});

it('refuses a file whose commit is not the quran text commit', function (): void {
    riwayahTestNumbers(['shubah' => ['1' => ['first' => 1, 'words' => [2]]]], commit: 'not-the-commit');

    expect(fn () => RiwayahAyahs::supports('shubah'))->toThrow(InvalidArgumentException::class);
});

it('refuses a missing numbers file', function (): void {
    config(['quran.recitation_timings.riwayah_ayahs' => 'riwayah/testing/missing-'.bin2hex(random_bytes(4)).'.json']);

    expect(fn () => RiwayahAyahs::supports('shubah'))->toThrow(InvalidArgumentException::class);
});

it('reads the committed numbers file when it exists, with the riwayat totals and no Arabic letters', function (): void {
    config(['quran.recitation_timings.riwayah_ayahs' => 'riwayah/ayah-words-7bdefde.json']);
    $path = resource_path('riwayah/ayah-words-7bdefde.json');

    if (! is_file($path)) {
        $this->markTestSkipped('The committed riwayah numbers file is not in the working tree yet (step 12).');
    }

    expect(RiwayahAyahs::total('shubah'))->toBe(6236)
        ->and(RiwayahAyahs::total('warsh'))->toBe(6214)
        ->and(RiwayahAyahs::total('qalun'))->toBe(6214)
        ->and(RiwayahAyahs::ayahsFor('warsh', 1)[0])->toBe(0)
        ->and(RiwayahAyahs::ayahsFor('shubah', 1)[0])->toBe(1)
        ->and(preg_match('/[\x{0600}-\x{06FF}]/u', (string) file_get_contents($path)))->toBe(0);

    foreach (['shubah', 'warsh', 'qalun'] as $riwayah) {
        foreach (range(1, 114) as $chapter) {
            expect(RiwayahAyahs::chapterCount($riwayah, $chapter))->toBeGreaterThan(0);
        }
    }
});
