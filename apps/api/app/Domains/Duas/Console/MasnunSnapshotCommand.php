<?php

declare(strict_types=1);

namespace App\Domains\Duas\Console;

use App\Domains\Duas\Exceptions\DuasSourceException;
use App\Domains\Duas\Sources\MasnunSnapshotter;
use App\Integrations\MasnunDua\MasnunDuaRequestException;
use Illuminate\Console\Command;

final class MasnunSnapshotCommand extends Command
{
    protected $signature = 'duas:snapshot-masnun';

    protected $description = 'Fetch the pinned islamicapi/masnun-dua files (no API key) and write their SHA-256 manifest (ADR 0105 step 2).';

    public function handle(MasnunSnapshotter $snapshotter): int
    {
        try {
            $result = $snapshotter->take();
        } catch (DuasSourceException|MasnunDuaRequestException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $this->info('Snapshot written: '.$result['directory']);
        $this->line('files='.$result['files'].' fetched='.$result['fetched']);
        $this->line('manifest_sha256='.$result['manifest_sha256']);
        $this->line("Pin for config/duas.php (duas.masnun.manifest_sha256): '".$result['manifest_sha256']."'");

        return self::SUCCESS;
    }
}
