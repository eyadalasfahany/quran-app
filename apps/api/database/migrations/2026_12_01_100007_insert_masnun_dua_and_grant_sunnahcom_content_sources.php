<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/*
| ADR 0105 step 8 (developer decisions, 1 Dec 2026): the masnun-dua source is granted on the README statement, and
| sunnahcom is granted for the Duas use on the terms in Sunnah.com's email of 1 Dec 2026. No key is stored here.
| Down keeps the rows and sets them back to pending, so a rollback never breaks resources that reference them.
*/
return new class extends Migration
{
    private const string MASNUN = 'masnun-dua';

    private const string SUNNAH = 'sunnahcom';

    private const string MASNUN_NOTES = 'Granted by developer decision (ADR 0105, 1 Dec 2026) on the README of islamicapi/masnun-dua: "free and open source, use it for any purpose, no attribution required". No LICENSE file. Pinned by commit and SHA-256 manifest; no IslamicAPI key is used or stored.';

    private const string SUNNAH_NOTES = 'Granted for the Duas use (ADR 0105, 1 Dec 2026). Basis: Sunnah.com terms, email 1 Dec 2026: own cache/database, monthly refresh, key server-side only. Used from the committed dump extract only.';

    private const string SUNNAH_PREVIOUS_NOTES = 'API key requested 1 Nov 2026. Written terms not yet received. The long-term source (ADR 0042 §8); a later migration sets this to granted after the developer reads the terms (the ADR 0038 pattern).';

    public function up(): void
    {
        DB::table('content_sources')->updateOrInsert(
            ['code' => self::MASNUN],
            function (bool $exists): array {
                $values = [
                    'name' => 'IslamicAPI masnun-dua',
                    'licence_url' => 'https://github.com/islamicapi/masnun-dua',
                    'attribution_ar' => 'IslamicAPI (masnun-dua)',
                    'attribution_en' => 'IslamicAPI (masnun-dua)',
                    'permission_status' => 'granted',
                    'notes' => self::MASNUN_NOTES,
                    'updated_at' => now(),
                ];

                return $exists ? $values : [...$values, 'created_at' => now()];
            },
        );

        DB::table('content_sources')->updateOrInsert(
            ['code' => self::SUNNAH],
            function (bool $exists): array {
                $values = [
                    'permission_status' => 'granted',
                    'notes' => self::SUNNAH_NOTES,
                    'updated_at' => now(),
                ];

                return $exists
                    ? $values
                    : [...$values, 'name' => 'Sunnah.com', 'licence_url' => 'https://sunnah.com/developers', 'attribution_ar' => '', 'attribution_en' => 'Sunnah.com', 'created_at' => now()];
            },
        );
    }

    public function down(): void
    {
        DB::table('content_sources')->where('code', self::MASNUN)->update([
            'permission_status' => 'pending',
            'notes' => 'Reverted: masnun-dua grant (ADR 0105 step 8) rolled back.',
            'updated_at' => now(),
        ]);

        DB::table('content_sources')->where('code', self::SUNNAH)->update([
            'permission_status' => 'pending',
            'notes' => self::SUNNAH_PREVIOUS_NOTES,
            'updated_at' => now(),
        ]);
    }
};
