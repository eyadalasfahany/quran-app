<?php

declare(strict_types=1);

use App\Domains\Duas\Exceptions\DuasSourceException;
use App\Domains\Duas\Sources\SunnahHisnExtractor;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\File;

const DUAS_HISN_FIXTURE = __DIR__.'/../../Fixtures/duas/sunnah-hisn-mini.sql';

beforeEach(function (): void {
    config(['duas.sunnah_hisn.output' => sys_get_temp_dir().'/duas-sunnah-hisn-'.bin2hex(random_bytes(4)).'.json']);
    config(['duas.sunnah_hisn.sha256' => null]);
});

afterEach(function (): void {
    File::delete((string) config('duas.sunnah_hisn.output'));
});

function duasHisnExpected(): array
{
    return [
        'source' => 'sunnah.com HadithTable, collection hisn',
        'dump_completed' => '2001-02-03 04:05:06',
        'rows' => [
            [
                'hadith_number' => '2',
                'book_number' => '1',
                'bab_id' => '1.00',
                'arabic_bab_name' => 'باب تجريبي ١',
                'arabic_text' => null,
                'arabic_urn' => 1,
            ],
            [
                'hadith_number' => '1',
                'book_number' => '1',
                'bab_id' => '1.00',
                'arabic_bab_name' => 'باب تجريبي ١',
                'arabic_text' => "نص تجريبي '١' ثان\nسطر",
                'arabic_urn' => 2,
            ],
        ],
    ];
}

it('writes only the hisn rows, unescaped byte for byte, sorted by arabicURN', function (): void {
    $this->artisan('duas:sunnah-extract', ['dump' => DUAS_HISN_FIXTURE])->assertSuccessful();

    $written = json_decode((string) File::get((string) config('duas.sunnah_hisn.output')), true, 512, JSON_THROW_ON_ERROR);

    expect($written)->toBe(duasHisnExpected());
});

it('gives the same bytes on a re-run and prints the file hash and row count', function (): void {
    $output = (string) config('duas.sunnah_hisn.output');

    $this->artisan('duas:sunnah-extract', ['dump' => DUAS_HISN_FIXTURE])->assertSuccessful();
    $first = (string) File::get($output);

    $sha = hash('sha256', $first);

    $this->artisan('duas:sunnah-extract', ['dump' => DUAS_HISN_FIXTURE])
        ->expectsOutputToContain('sha256='.$sha)
        ->expectsOutputToContain('rows=2')
        ->assertSuccessful();

    expect((string) File::get($output))->toBe($first);
});

it('reads a gzipped dump to the same output', function (): void {
    $gz = sys_get_temp_dir().'/duas-hisn-'.bin2hex(random_bytes(4)).'.sql.gz';
    File::put($gz, gzencode((string) File::get(DUAS_HISN_FIXTURE)));

    try {
        $this->artisan('duas:sunnah-extract', ['dump' => $gz])->assertSuccessful();

        expect(json_decode((string) File::get((string) config('duas.sunnah_hisn.output')), true, 512, JSON_THROW_ON_ERROR))
            ->toBe(duasHisnExpected());
    } finally {
        File::delete($gz);
    }
});

it('refuses to write when the extract does not match the pin', function (): void {
    config(['duas.sunnah_hisn.sha256' => str_repeat('0', 64)]);

    $this->artisan('duas:sunnah-extract', ['dump' => DUAS_HISN_FIXTURE])->assertFailed();

    expect(File::exists((string) config('duas.sunnah_hisn.output')))->toBeFalse();
});

it('fails on a truncated dump with no Dump completed line', function (): void {
    $truncated = sys_get_temp_dir().'/duas-hisn-trunc-'.bin2hex(random_bytes(4)).'.sql';
    File::put($truncated, implode('', array_filter(file(DUAS_HISN_FIXTURE), fn (string $line): bool => ! str_contains($line, 'Dump completed'))));

    try {
        expect(fn () => app(SunnahHisnExtractor::class)->extract($truncated))
            ->toThrow(DuasSourceException::class, 'Dump completed');
    } finally {
        File::delete($truncated);
    }
});

it('registers duas:sunnah-extract', function (): void {
    expect(app(Kernel::class)->all())->toHaveKey('duas:sunnah-extract');
});

const DUAS_HISN_ENGLISH_FIXTURE = __DIR__.'/../../Fixtures/duas/sunnah-hisn-english.sql';

it('keeps the inner content of the first translation span exactly', function (): void {
    $english = app(SunnahHisnExtractor::class)->englishTranslations(DUAS_HISN_ENGLISH_FIXTURE);

    expect($english['translations'])->toBe(['1' => 'FIXTURE translation 1']);
});

it('lists a row whose translation holds markup, nested spans included, and gives no entry for it or for a row without a span', function (): void {
    $english = app(SunnahHisnExtractor::class)->englishTranslations(DUAS_HISN_ENGLISH_FIXTURE);

    expect($english['excluded_markup'])->toBe(['2', '3'])
        ->and($english['translations'])->not->toHaveKey('2')
        ->and($english['translations'])->not->toHaveKey('3')
        ->and($english['translations'])->not->toHaveKey('4')
        ->and($english['translations'])->not->toHaveKey('5');
});

it('gives the same English bytes on a re-run', function (): void {
    $extractor = app(SunnahHisnExtractor::class);

    expect($extractor->encode($extractor->englishTranslations(DUAS_HISN_ENGLISH_FIXTURE)))
        ->toBe($extractor->encode($extractor->englishTranslations(DUAS_HISN_ENGLISH_FIXTURE)));
});
