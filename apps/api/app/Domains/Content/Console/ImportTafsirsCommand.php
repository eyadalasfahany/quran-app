<?php

declare(strict_types=1);

namespace App\Domains\Content\Console;

use App\Domains\Content\Exceptions\TafsirImportException;
use App\Domains\Content\Services\TafsirImporter;
use Illuminate\Console\Command;

final class ImportTafsirsCommand extends Command
{
    protected $signature = 'tafsirs:import
        {--defer-pack : Do not queue the packs; content:ensure-packs builds them}';

    protected $description = 'Import the committed tafsirs that Quran Foundation does not have (ADR 0144). Unchanged books write nothing.';

    public function handle(TafsirImporter $importer): int
    {
        // One book is about 27 MB of text.
        ini_set('memory_limit', '-1');

        $failed = false;

        /** @var array<string, array{path: string, sha256: string, name: string, name_ar: string, author_name: string, removed_pattern: string|null, misplaced: list<string>}> $books */
        $books = config('tafsirs.books', []);

        foreach ($books as $sourceKey => $book) {
            try {
                $written = $importer->import($sourceKey, $book, (bool) $this->option('defer-pack'));
                $this->line($sourceKey.': '.($written === null ? 'unchanged' : $written.' passages'));
            } catch (TafsirImportException $exception) {
                $this->error($sourceKey.': '.$exception->getMessage());
                $failed = true;
            }
        }

        return $failed ? self::FAILURE : self::SUCCESS;
    }
}
