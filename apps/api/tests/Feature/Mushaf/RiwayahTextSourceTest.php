<?php

declare(strict_types=1);

use App\Domains\Mushaf\Exceptions\RiwayahTextException;
use App\Domains\Mushaf\Sources\RiwayahTextSource;

require_once __DIR__.'/../../Support/RiwayahTextFixtures.php';

beforeEach(function (): void {
    riwayahTextUse(resource_path('riwayah-text'));
});

afterEach(function (): void {
    riwayahTextCleanup();
});

it('loads every riwayah with the ayah count of its manifest entry', function (): void {
    $source = app(RiwayahTextSource::class);

    expect($source->load('shubah')->ayahCount)->toBe(6236)
        ->and(count($source->load('shubah')->verses))->toBe(6236)
        ->and($source->load('warsh')->ayahCount)->toBe(6214)
        ->and(count($source->load('warsh')->verses))->toBe(6214)
        ->and($source->load('qalun')->ayahCount)->toBe(6214)
        ->and(count($source->load('qalun')->verses))->toBe(6214);
});

it('keeps every ayah byte for byte: text followed by mark is the released ayah', function (): void {
    $source = app(RiwayahTextSource::class);

    foreach (['shubah', 'warsh', 'qalun'] as $key) {
        $released = [];

        foreach (json_decode((string) file_get_contents(resource_path('riwayah-text/'.$key.'.json')), true, 512, JSON_THROW_ON_ERROR) as $row) {
            $released[$row['sura_no'].':'.$row['aya_no']] = $row['aya_text'];
        }

        $mismatches = 0;

        foreach ($source->load($key)->verses as $verse) {
            if (($released[$verse->surah.':'.$verse->ayah] ?? null) !== $verse->text.$verse->mark) {
                $mismatches++;
            }
        }

        expect($mismatches)->toBe(0)
            ->and(count($released))->toBe(count($source->load($key)->verses));
    }
});

it('gives the font bytes whose SHA-256 is the manifest hash', function (): void {
    $source = app(RiwayahTextSource::class);

    foreach (['shubah', 'warsh', 'qalun'] as $key) {
        $edition = $source->load($key);
        $manifest = riwayahTextManifest(resource_path('riwayah-text'));

        expect(hash('sha256', $edition->fontBytes))->toBe($manifest['riwayat'][$key]['font']['sha256'])
            ->and($edition->fontSha256)->toBe($manifest['riwayat'][$key]['font']['sha256']);
    }
});

it('reaches every Hafs ayah, except Hafs 1:1 for Warsh and Qalun (their basmala is unnumbered)', function (): void {
    $source = app(RiwayahTextSource::class);
    $hafsCounts = [];

    foreach ($source->load('shubah')->verses as $verse) {
        $hafsCounts[$verse->surah] = ($hafsCounts[$verse->surah] ?? 0) + 1;
    }

    foreach (['shubah' => [], 'warsh' => ['1:1'], 'qalun' => ['1:1']] as $key => $expectedMissing) {
        $reached = [];

        foreach ($source->load($key)->verses as $verse) {
            for ($hafs = $verse->hafsFirst; $hafs <= $verse->hafsLast; $hafs++) {
                $reached[$verse->surah.':'.$hafs] = true;
            }
        }

        $missing = [];

        foreach ($hafsCounts as $surah => $count) {
            for ($ayah = 1; $ayah <= $count; $ayah++) {
                if (! isset($reached[$surah.':'.$ayah])) {
                    $missing[] = $surah.':'.$ayah;
                }
            }
        }

        expect($missing)->toBe($expectedMissing);
    }
});

it('maps Warsh and Qalun 2:1 to Hafs 1-2 and 2:253 and 2:254 to Hafs 255', function (): void {
    $source = app(RiwayahTextSource::class);

    foreach (['warsh', 'qalun'] as $key) {
        $verses = [];

        foreach ($source->load($key)->verses as $verse) {
            $verses[$verse->surah.':'.$verse->ayah] = $verse;
        }

        expect([$verses['2:1']->hafsFirst, $verses['2:1']->hafsLast])->toBe([1, 2])
            ->and([$verses['2:253']->hafsFirst, $verses['2:253']->hafsLast])->toBe([255, 255])
            ->and([$verses['2:254']->hafsFirst, $verses['2:254']->hafsLast])->toBe([255, 255]);
    }
});

it('refuses a text file changed by one byte against its manifest', function (): void {
    $directory = riwayahTextCopy();
    riwayahTextUse($directory);
    file_put_contents($directory.'/warsh.json', ' ', FILE_APPEND);

    expect(fn () => app(RiwayahTextSource::class)->load('warsh'))->toThrow(RiwayahTextException::class);
});

it('refuses a font file changed by one byte against its manifest', function (): void {
    $directory = riwayahTextCopy();
    riwayahTextUse($directory);
    file_put_contents($directory.'/qalun.ttf', "\0", FILE_APPEND);

    expect(fn () => app(RiwayahTextSource::class)->load('qalun'))->toThrow(RiwayahTextException::class);
});

it('refuses an ayah whose text and mark do not join back to the released bytes', function (): void {
    $directory = riwayahTextCopy();
    riwayahTextUse($directory);
    $rows = json_decode((string) file_get_contents($directory.'/shubah.json'), true, 512, JSON_THROW_ON_ERROR);
    $rows[0]['aya_text'] .= "\n";
    file_put_contents($directory.'/shubah.json', json_encode($rows, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    riwayahTextRecordFile($directory, 'shubah', 'text');

    expect(fn () => app(RiwayahTextSource::class)->load('shubah'))->toThrow(RiwayahTextException::class);
});

it('refuses a riwayah that is not in the manifest', function (): void {
    expect(fn () => app(RiwayahTextSource::class)->load('duri'))->toThrow(RiwayahTextException::class);
});
