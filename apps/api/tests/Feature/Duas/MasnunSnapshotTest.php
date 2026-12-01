<?php

declare(strict_types=1);

use App\Domains\Duas\Exceptions\DuasSourceException;
use App\Domains\Duas\Sources\MasnunSnapshotReader;
use App\Domains\Duas\Sources\MasnunSnapshotter;
use App\Integrations\MasnunDua\MasnunDuaClient;
use App\Integrations\MasnunDua\MasnunDuaRequestException;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;

const DUAS_MASNUN_RAW = 'https://raw.githubusercontent.com/islamicapi/masnun-dua/5b615c53c271f348432cc8913b81f7a220aea114/';

beforeEach(function (): void {
    config([
        'duas.masnun.storage_root' => sys_get_temp_dir().'/duas-masnun-'.bin2hex(random_bytes(4)),
        'duas.masnun.dua_count' => 3,
        'duas.masnun.gap_ms' => 0,
        'duas.masnun.retry_delay_ms' => 0,
        'duas.masnun.tries' => 1,
        'duas.masnun.manifest_sha256' => null,
    ]);
    Http::preventStrayRequests();
});

afterEach(function (): void {
    File::deleteDirectory((string) config('duas.masnun.storage_root'));
});

/**
 * Placeholder files only: no dua text.
 *
 * @return array<string, Response>
 */
function duasMasnunFakeSource(): array
{
    $json = fn (array $value): string => json_encode($value, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);

    return [
        DUAS_MASNUN_RAW.'translation/ar/dua_1.json' => Http::response($json(['id' => 1, 'arabic' => 'نص تجريبي 1', 'reference' => 'FIXTURE reference 1'])),
        DUAS_MASNUN_RAW.'translation/ar/dua_2.json' => Http::response($json(['id' => 2, 'arabic' => 'نص تجريبي 2', 'reference' => 'FIXTURE reference 2'])),
        DUAS_MASNUN_RAW.'translation/ar/dua_3.json' => Http::response($json(['id' => 3, 'arabic' => '', 'reference' => null])),
        DUAS_MASNUN_RAW.'translation/en/dua_1.json' => Http::response($json(['id' => 1, 'translation' => "FIXTURE meaning 1\n\nFIXTURE narration tail"])),
        DUAS_MASNUN_RAW.'translation/en/dua_2.json' => Http::response($json(['id' => 2, 'translation' => 'FIXTURE meaning 2'])),
        DUAS_MASNUN_RAW.'translation/en/dua_3.json' => Http::response($json(['id' => 3, 'translation' => null])),
        DUAS_MASNUN_RAW.'categories/ar.json' => Http::response($json([['id' => 1, 'name' => 'FIXTURE category']])),
        DUAS_MASNUN_RAW.'sub-categories/ar.json' => Http::response($json([['id' => 1, 'category_id' => 1, 'name' => 'FIXTURE sub']])),
    ];
}

it('writes the pinned files as received and a manifest of their SHA-256 hashes', function (): void {
    Http::fake(duasMasnunFakeSource());

    $result = app(MasnunSnapshotter::class)->take();

    $manifest = json_decode((string) File::get($result['directory'].'/manifest.json'), true, 512, JSON_THROW_ON_ERROR);

    expect($result['files'])->toBe(8)
        ->and($result['fetched'])->toBe(8)
        ->and(hash('sha256', (string) File::get($result['directory'].'/manifest.json')))->toBe($result['manifest_sha256'])
        ->and(array_keys($manifest))->toBe([
            'categories/ar.json',
            'sub-categories/ar.json',
            'translation/ar/dua_1.json',
            'translation/ar/dua_2.json',
            'translation/ar/dua_3.json',
            'translation/en/dua_1.json',
            'translation/en/dua_2.json',
            'translation/en/dua_3.json',
        ]);

    foreach ($manifest as $path => $hash) {
        expect(hash('sha256', (string) File::get($result['directory'].'/'.$path)))->toBe($hash);
    }
});

it('skips files already present on a re-run', function (): void {
    Http::fake(duasMasnunFakeSource());

    app(MasnunSnapshotter::class)->take();
    $second = app(MasnunSnapshotter::class)->take();

    Http::assertSentCount(8);
    expect($second['fetched'])->toBe(0)
        ->and($second['files'])->toBe(8);
});

it('refuses a snapshot whose stored file no longer matches the manifest', function (): void {
    Http::fake(duasMasnunFakeSource());

    $result = app(MasnunSnapshotter::class)->take();
    File::put($result['directory'].'/translation/ar/dua_2.json', '{"arabic":"نص تجريبي مختلف"}');

    expect(fn () => app(MasnunSnapshotter::class)->take())
        ->toThrow(DuasSourceException::class, 'does not match its manifest hash');
});

it('refuses to write the manifest when it does not match the pin', function (): void {
    Http::fake(duasMasnunFakeSource());
    config(['duas.masnun.manifest_sha256' => str_repeat('0', 64)]);

    expect(fn () => app(MasnunSnapshotter::class)->take())
        ->toThrow(DuasSourceException::class, 'does not match its pin');

    expect(File::exists((string) config('duas.masnun.storage_root').'/5b615c53c271f348432cc8913b81f7a220aea114/manifest.json'))
        ->toBeFalse();
});

it('accepts the manifest when it matches the pin', function (): void {
    Http::fake(duasMasnunFakeSource());
    $first = app(MasnunSnapshotter::class)->take();
    config(['duas.masnun.manifest_sha256' => $first['manifest_sha256']]);

    expect(app(MasnunSnapshotter::class)->take()['manifest_sha256'])->toBe($first['manifest_sha256']);
});

it('reads the stored Arabic text, reference and text hash through the reader', function (): void {
    Http::fake(duasMasnunFakeSource());
    app(MasnunSnapshotter::class)->take();

    $reader = app(MasnunSnapshotReader::class);

    expect($reader->exists(1))->toBeTrue()
        ->and($reader->exists(4))->toBeFalse()
        ->and($reader->arabicText(1))->toBe('نص تجريبي 1')
        ->and($reader->reference(1))->toBe('FIXTURE reference 1')
        ->and($reader->sourceTextSha256(1))->toBe(hash('sha256', 'نص تجريبي 1'))
        ->and($reader->arabicText(3))->toBe('')
        ->and($reader->reference(3))->toBe('')
        ->and($reader->categories())->toBe([['id' => 1, 'name' => 'FIXTURE category']])
        ->and($reader->subCategories()[0]['category_id'])->toBe(1);

    expect(fn () => $reader->arabicText(4))->toThrow(DuasSourceException::class);
});

it('returns the English meaning cut at the first blank line, never the narration after it', function (): void {
    Http::fake(duasMasnunFakeSource());
    app(MasnunSnapshotter::class)->take();

    $reader = app(MasnunSnapshotReader::class);

    expect($reader->englishMeaning(1))->toBe('FIXTURE meaning 1')
        ->and($reader->englishMeaning(2))->toBe('FIXTURE meaning 2')
        ->and($reader->englishMeaning(3))->toBeNull();
});

it('fails when a pinned file is missing at the pinned commit', function (): void {
    $files = duasMasnunFakeSource();
    $files[DUAS_MASNUN_RAW.'translation/ar/dua_2.json'] = Http::response('', 404);
    Http::fake($files);

    expect(fn () => app(MasnunSnapshotter::class)->take())
        ->toThrow(MasnunDuaRequestException::class, 'not found');
});

it('only requests pinned Masnun paths', function (): void {
    expect(fn () => app(MasnunDuaClient::class)->url('../secrets.json'))
        ->toThrow(MasnunDuaRequestException::class, 'not a Masnun file');
});

it('registers duas:snapshot-masnun', function (): void {
    expect(app(Kernel::class)->all())->toHaveKey('duas:snapshot-masnun');
});
