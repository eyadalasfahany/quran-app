<?php

declare(strict_types=1);

namespace App\Domains\Duas\Console;

use App\Domains\Duas\Exceptions\DuasSourceException;
use App\Domains\Duas\Sources\SunnahHisnExtractor;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

final class SunnahHisnEnglishCommand extends Command
{
    protected $signature = 'duas:sunnah-english {dump : Path to a local sunnah.com HadithTable dump (.sql or .sql.gz)}';

    protected $description = 'Extract the English hisn translations from a local dump into a JSON file (ADR 0105 step 7). No database, no API.';

    public function handle(SunnahHisnExtractor $extractor): int
    {
        $dump = (string) $this->argument('dump');

        if (! File::isFile($dump)) {
            $this->error('The dump file does not exist or is not readable.');

            return self::FAILURE;
        }

        try {
            $extract = $extractor->englishTranslations($dump);
        } catch (DuasSourceException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $json = json_encode($extract, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR)."\n";
        $output = (string) config('duas.sunnah_hisn_en.output');
        File::ensureDirectoryExists(dirname($output));
        File::put($output, $json);

        $this->info('English extract written: '.$output);
        $this->line('translations='.count($extract['translations']).' excluded_markup='.count($extract['excluded_markup']));
        $this->line('excluded_markup_ids='.implode(',', $extract['excluded_markup']));
        $this->line('sha256='.hash('sha256', $json));

        return self::SUCCESS;
    }
}
