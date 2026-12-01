<?php

declare(strict_types=1);

namespace App\Domains\Duas\Console;

use App\Domains\Duas\Exceptions\DuasSourceException;
use App\Domains\Duas\Sources\SunnahHisnExtractor;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

final class SunnahHisnExtractCommand extends Command
{
    protected $signature = 'duas:sunnah-extract {dump : Path to a local sunnah.com HadithTable dump (.sql or .sql.gz)}';

    protected $description = 'Extract the hisn rows from a local sunnah.com dump into the SHA-256-pinned JSON (ADR 0105 step 3). No database, no API.';

    public function handle(SunnahHisnExtractor $extractor): int
    {
        $dump = (string) $this->argument('dump');

        if (! File::isFile($dump)) {
            $this->error('The dump file does not exist or is not readable.');

            return self::FAILURE;
        }

        try {
            $extract = $extractor->extract($dump);
        } catch (DuasSourceException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $json = $extractor->encode($extract);
        $sha256 = hash('sha256', $json);
        $pin = config('duas.sunnah_hisn.sha256');

        if (is_string($pin) && $pin !== '' && ! hash_equals($pin, $sha256)) {
            $this->error('The extract does not match its pin in config (duas.sunnah_hisn.sha256); the file was not written.');
            $this->line('sha256='.$sha256);

            return self::FAILURE;
        }

        $output = (string) config('duas.sunnah_hisn.output');
        File::ensureDirectoryExists(dirname($output));
        File::put($output, $json);

        $this->info('Extract written: '.$output);
        $this->line('rows='.count($extract['rows']).' dump_completed='.$extract['dump_completed']);
        $this->line('sha256='.$sha256);

        if (! is_string($pin) || $pin === '') {
            $this->line("Pin for config/duas.php (duas.sunnah_hisn.sha256): '".$sha256."'");
        }

        return self::SUCCESS;
    }
}
