<?php

declare(strict_types=1);

namespace App\Domains\Mosques\Services;

use App\Domains\Mosques\Models\Mosque;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Replaces the mosques table from a JSON extract (ADR 0122).
 * A missing or empty file leaves the table as it is.
 */
final class MosqueImporter
{
    public const VERSION_KEY = 'mosques.version';

    public function __construct(private readonly MosqueExtractReader $extract) {}

    public function import(string $path): ?int
    {
        $rows = $this->extract->read($path);
        if ($rows === null || $rows === []) {
            return null;
        }

        DB::transaction(function () use ($rows): void {
            Mosque::query()->delete();
            foreach (array_chunk($rows, 500) as $chunk) {
                Mosque::query()->insert($chunk);
            }
        });

        Cache::forever(self::VERSION_KEY, ((int) Cache::get(self::VERSION_KEY, 0)) + 1);

        return count($rows);
    }
}
