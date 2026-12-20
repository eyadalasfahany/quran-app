<?php

declare(strict_types=1);

namespace App\Domains\Mosques\Console;

use App\Domains\Mosques\Services\MosqueImporter;
use Illuminate\Console\Command;

/** Loads the JSON extract into MySQL (ADR 0122). The scheduler runs this on the 1st of each month. */
final class ImportMosquesCommand extends Command
{
    protected $signature = 'mosques:import
        {path? : JSON extract. Defaults to MOSQUES_EXTRACT_PATH}';

    protected $description = 'Replace the mosques table from the JSON extract. A missing file leaves the table as it is.';

    public function handle(MosqueImporter $importer): int
    {
        $path = $this->argument('path');
        if (! is_string($path) || $path === '') {
            $configured = config('mosques.extract');
            $path = is_string($configured) ? $configured : '';
        }

        if ($path === '') {
            $this->error('No extract path. Set MOSQUES_EXTRACT_PATH or pass a path.');

            return self::FAILURE;
        }

        $count = $importer->import($path);
        if ($count === null) {
            $this->error('Extract missing or empty. The table was left as it is.');

            return self::FAILURE;
        }

        $this->info('Imported '.$count.' mosques.');

        return self::SUCCESS;
    }
}
