<?php

declare(strict_types=1);

namespace App\Domains\PrayerFiqh\Console;

use App\Domains\Content\Packs\PackBuildException;
use App\Domains\PrayerFiqh\Data\ImportReport;
use App\Domains\PrayerFiqh\Services\PrayerFiqhImporter;
use Illuminate\Console\Command;

final class ImportPrayerFiqhCommand extends Command
{
    protected $signature = 'prayer-fiqh:import
        {path? : Reviewed catalogue JSON from apps/api/database/data/prayer-fiqh/}
        {--dry-run : Validate only; write no rows}
        {--build-packs : Build the prayer fiqh pack now instead of queueing it}
        {--defer-pack : Neither build nor queue the pack}';

    protected $description = 'Import the prayer fiqh catalogue (ADR 0111). No content_sources permission gate.';

    public function handle(PrayerFiqhImporter $importer): int
    {
        if ($this->option('build-packs') && $this->option('defer-pack')) {
            $this->error('Choose --build-packs or --defer-pack, not both.');

            return self::FAILURE;
        }

        $pathArg = $this->argument('path');

        try {
            $report = $importer->run(
                is_string($pathArg) && $pathArg !== '' ? $pathArg : null,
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
