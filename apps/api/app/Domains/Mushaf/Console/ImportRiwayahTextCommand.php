<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Console;

use App\Domains\Mushaf\Exceptions\RiwayahTextException;
use App\Domains\Mushaf\Records\RiwayahTextImportResult;
use App\Domains\Mushaf\Services\RiwayahTextImporter;
use Illuminate\Console\Command;

/**
 * Imports the committed riwayah text files as one resource per riwayah (ADR 0100). start-web.sh runs it with --defer-pack
 * before content:ensure-packs builds the packs.
 */
final class ImportRiwayahTextCommand extends Command
{
    protected $signature = 'riwayah-text:import
        {--defer-pack : Write the resource rows and bump versions, but queue no pack build (ADR 0044)}';

    protected $description = 'Import the committed riwayah text files (Shu\'bah, Warsh, Qalun) as riwayah text resources (ADR 0100).';

    public function handle(RiwayahTextImporter $importer): int
    {
        try {
            $results = $importer->run((bool) $this->option('defer-pack'));
        } catch (RiwayahTextException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $this->table(['Riwayah', 'Outcome', 'Version'], array_map(
            fn (RiwayahTextImportResult $result): array => [$result->key, $result->outcome->value, $result->version],
            $results,
        ));

        return self::SUCCESS;
    }
}
