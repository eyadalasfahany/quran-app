<?php

declare(strict_types=1);

namespace App\Domains\WordMeanings\Console;

use App\Domains\Content\Packs\PackBuildException;
use App\Domains\WordMeanings\Data\ImportReport;
use App\Domains\WordMeanings\Services\WordMeaningsImporter;
use Illuminate\Console\Command;

final class ImportWordMeaningsCommand extends Command
{
    protected $signature = 'word-meanings:import
        {--dry-run : Validate only; write no rows}
        {--build-packs : Build the word meanings pack now instead of queueing it}
        {--defer-pack : Neither build nor queue the pack}';

    protected $description = 'Import the word meanings CSV (ADR 0123, Itqan muyassar gharib). No permission gate beyond the granted source.';

    public function handle(WordMeaningsImporter $importer): int
    {
        if ($this->option('build-packs') && $this->option('defer-pack')) {
            $this->error('Choose --build-packs or --defer-pack, not both.');

            return self::FAILURE;
        }

        try {
            $report = $importer->run(
                null,
                (bool) $this->option('dry-run'),
                (bool) $this->option('build-packs'),
                (bool) $this->option('defer-pack'),
            );
        } catch (PackBuildException $exception) {
            // The build runs inside the import transaction, so its failure rolls the rows back too.
            $this->error('The pack build failed, so nothing was imported: '.$exception->getMessage());

            return self::FAILURE;
        }

        $this->line('Status: '.$report->status);

        if ($report->content !== []) {
            $encoded = json_encode($report->content, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
            if (is_string($encoded)) {
                $this->line($encoded);
            }
        }

        return match ($report->status) {
            ImportReport::STATUS_INVALID => self::FAILURE,
            default => self::SUCCESS,
        };
    }
}
