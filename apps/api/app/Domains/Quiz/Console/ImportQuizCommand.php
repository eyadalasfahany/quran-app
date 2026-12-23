<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Console;

use App\Domains\Content\Packs\PackBuildException;
use App\Domains\Quiz\Data\ImportReport;
use App\Domains\Quiz\Services\QuizImporter;
use Illuminate\Console\Command;

final class ImportQuizCommand extends Command
{
    protected $signature = 'quiz:import
        {--download : Fetch and verify the pinned bank into the source cache first; without it the cached copy is read}
        {--dry-run : Pick, link and validate in memory; write no rows}
        {--build-packs : Build the quiz pack now instead of queueing it}
        {--defer-pack : Neither build nor queue the pack (the web service builds it at start)}';

    protected $description = 'Import the quiz questions (ADR 0140) from the pinned Dorar bank: pick 1,000 by code, link verses, write MySQL.';

    public function handle(QuizImporter $importer): int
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
                (bool) $this->option('download'),
            );
        } catch (PackBuildException $exception) {
            // The build runs inside the import transaction, so its failure rolls the rows back too.
            $this->error('The pack build failed, so nothing was imported: '.$exception->getMessage());

            return self::FAILURE;
        }

        $this->line('Status: '.$report->status);

        if ($report->content !== []) {
            $encoded = json_encode($report->content, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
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
