<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Console;

use App\Domains\Hadith\Exceptions\HadithSourceFormatException;
use App\Domains\Hadith\Services\MusnadSourceMeasurer;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

/**
 * Dev only (plan hadith-musnad-ahmad §8, step 1): measures the pinned Musnad Ahmad file and writes counts, numbers and line
 * numbers (never text) to storage/app/hadith/proposals/musnad/report.json. Refused in production before any file is read.
 */
final class MeasureMusnadCommand extends Command
{
    private const string PIN_KEY = 'hadith.openiti_collections.ahmad';

    protected $signature = 'hadith:measure-musnad
        {--openiti-dir= : Folder that holds the pinned OpenITI files (default config hadith.openiti.dir under storage/)}';

    protected $description = 'Dev only: measure the pinned Musnad Ahmad file (counts only) and write storage/app/hadith/proposals/musnad/report.json.';

    public function handle(MusnadSourceMeasurer $measurer): int
    {
        if (app()->isProduction()) {
            $this->error('hadith:measure-musnad is a developer tool and is disabled in production.');

            return self::FAILURE;
        }

        $openitiDir = $this->option('openiti-dir');
        $openitiDir = is_string($openitiDir) && $openitiDir !== '' ? $openitiDir : storage_path((string) config('hadith.openiti.dir'));

        $entry = config(self::PIN_KEY);

        if (! is_array($entry) || ! is_string($entry['path'] ?? null) || ! is_string($entry['sha256'] ?? null)) {
            $this->error('Config ['.self::PIN_KEY.'] has no path and sha256.');

            return self::FAILURE;
        }

        $path = $openitiDir.'/'.$entry['path'];
        $bytes = is_file($path) ? file_get_contents($path) : false;

        if ($bytes === false) {
            $this->error('The Musnad Ahmad file is missing at the given folder (musnad_file_missing).');

            return self::FAILURE;
        }

        $sourceSha256 = hash('sha256', $bytes);

        if (! hash_equals($entry['sha256'], $sourceSha256)) {
            $this->error('The Musnad Ahmad file differs from its pin (musnad_sha_mismatch); nothing was written.');

            return self::FAILURE;
        }

        try {
            $report = $measurer->measure($bytes);
        } catch (HadithSourceFormatException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $report = ['source_sha256' => $sourceSha256, 'generated_at' => now()->toIso8601String()] + $report;

        $directory = storage_path('app/hadith/proposals/musnad');
        File::ensureDirectoryExists($directory);
        File::put($directory.'/report.json', json_encode($report, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)."\n");

        $heads = $report['heads'];
        $this->line('Musnad Ahmad measured: lines '.$report['lines'].'; heads '.$heads['total'].'; distinct numbers '.$report['distinct_numbers'].'; max number '.$report['max_number'].'; missing '.count($report['missing']).'; duplicated '.count($report['duplicated']).'; near misses '.$report['near_miss_count'].'; report written to '.$directory.'/report.json.');

        return self::SUCCESS;
    }
}
