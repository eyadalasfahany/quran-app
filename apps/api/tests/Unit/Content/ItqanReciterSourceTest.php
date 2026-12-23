<?php

declare(strict_types=1);

use App\Domains\Content\Mp3Quran\Mp3QuranFileId;
use App\Domains\Content\Mp3Quran\ReciterSource;
use Tests\TestCase;

uses(TestCase::class);

it('holds the itqan values of ADR 0124 decision 11', function (): void {
    $source = ReciterSource::itqan();

    expect($source->contentSource)->toBe('itqan')
        ->and($source->manifestSource)->toBe('itqan')
        ->and($source->keyPrefix)->toBe('audio/itqan/')
        ->and($source->fileIdBase)->toBe(1_500_000_000)
        ->and($source->manifestPathConfig)->toBe('quran.itqan_manifest_path')
        ->and($source->duplicatesConfig)->toBe('quran.itqan_duplicates')
        ->and($source->heldMoshafsConfig)->toBeNull()
        ->and($source->riwayahConfig)->toBe('quran.itqan_riwayat')
        ->and($source->releasedConfig)->toBe('quran.itqan_released_recitations');
});

it('gives itqan file ids in the 1.5e9 range', function (): void {
    $itqan = ReciterSource::itqan();

    expect(Mp3QuranFileId::for(198, 114, $itqan))->toBe(1_500_198_114)
        ->and(Mp3QuranFileId::for(11, 1, $itqan))->toBe(1_500_011_001);
});

it('keeps the three file-id ranges disjoint and ascending at the id limits', function (): void {
    $mp3quran = ReciterSource::mp3quran();
    $itqan = ReciterSource::itqan();
    $way2quran = ReciterSource::way2quran();

    $ranges = [
        [Mp3QuranFileId::for(1, 1, $mp3quran), Mp3QuranFileId::for(499_999, 114, $mp3quran)],
        [Mp3QuranFileId::for(1, 1, $itqan), Mp3QuranFileId::for(499_999, 114, $itqan)],
        [Mp3QuranFileId::for(1, 1, $way2quran), Mp3QuranFileId::for(499_999, 114, $way2quran)],
    ];

    expect($ranges)->toBe([
        [1_000_001_001, 1_499_999_114],
        [1_500_001_001, 1_999_999_114],
        [2_000_001_001, 2_499_999_114],
    ]);
});

it('refuses a moshaf or recitation id above 499999', function (): void {
    expect(fn () => Mp3QuranFileId::for(500_000, 1, ReciterSource::itqan()))
        ->toThrow(InvalidArgumentException::class, 'The moshaf id must be 499999 or less');
});

it('reads the legacy list form of a riwayah config as Hafs', function (): void {
    config(['quran.mp3quran_riwayat' => ['حفص عن عاصم']]);

    expect(ReciterSource::mp3quran()->riwayahMap())->toBe([
        'حفص عن عاصم' => ['key' => 'hafs', 'qirat' => 'Hafs'],
    ]);
});

it('reads the map form of a riwayah config as given and skips a malformed entry', function (): void {
    config(['quran.itqan_riwayat' => [
        'حفص عن عاصم' => ['key' => 'hafs', 'qirat' => 'Hafs'],
        'ورش عن نافع' => ['key' => 'warsh', 'qirat' => 'Warsh'],
        'قالون' => ['key' => 'qalun'],
    ]]);

    expect(ReciterSource::itqan()->riwayahMap())->toBe([
        'حفص عن عاصم' => ['key' => 'hafs', 'qirat' => 'Hafs'],
        'ورش عن نافع' => ['key' => 'warsh', 'qirat' => 'Warsh'],
    ]);
});
