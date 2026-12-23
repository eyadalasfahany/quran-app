<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * ADR 0124 decision 11: Itqan (Fanar) is the content source of the recitations copied to R2. The row is upserted so a
 * local row converges to these values. The attribution wording is a placeholder until the developer's wording (ADR 0124
 * decision 17). Licence: CC BY-NC-ND 4.0 on each asset, open access.
 */
return new class extends Migration
{
    private const string CODE = 'itqan';

    public function up(): void
    {
        DB::table('content_sources')->updateOrInsert(
            ['code' => self::CODE],
            function (bool $exists): array {
                $values = [
                    'name' => 'Itqan (Fanar) recitations',
                    'licence_url' => 'https://creativecommons.org/licenses/by-nc-nd/4.0/',
                    'attribution_ar' => 'Itqan (Fanar), cms.itqan.dev (CC BY-NC-ND 4.0)',
                    'attribution_en' => 'Itqan (Fanar), cms.itqan.dev (CC BY-NC-ND 4.0)',
                    'permission_status' => 'granted',
                    'notes' => 'ADR 0124: open-access CC BY-NC-ND recitations of the Itqan (Fanar) CMS, copied once to R2 with their bytes unchanged. No separate permission is needed or recorded.',
                    'updated_at' => now(),
                ];

                return $exists ? $values : [...$values, 'created_at' => now()];
            },
        );
    }

    /**
     * No-op: the rows may be referenced by resources, and a rollback must not delete them.
     */
    public function down(): void
    {
        // Intentionally empty.
    }
};
