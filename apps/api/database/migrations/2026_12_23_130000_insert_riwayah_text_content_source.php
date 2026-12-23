<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * ADR 0100: the King Fahd Complex riwayah text, published through Itqan (CC BY-NC-ND 4.0). The granted source is used for the
 * resources FK and the attribution the app shows; the files are committed under resources/riwayah-text/ with manifest.json.
 */
return new class extends Migration
{
    private const string CODE = 'itqan-riwayah-text';

    public function up(): void
    {
        if (DB::table('content_sources')->where('code', self::CODE)->exists()) {
            return;
        }

        $now = now();

        DB::table('content_sources')->insert([
            'code' => self::CODE,
            'name' => 'King Fahd Complex riwayah text (Itqan)',
            'licence_url' => 'https://creativecommons.org/licenses/by-nc-nd/4.0/',
            'attribution_ar' => 'مجمع الملك فهد لطباعة المصحف الشريف، عبر منصة إتقان (CC BY-NC-ND 4.0)',
            'attribution_en' => 'King Fahd Glorious Qur\'an Printing Complex, via Itqan (CC BY-NC-ND 4.0)',
            'permission_status' => 'granted',
            'notes' => 'ADR 0100: Itqan (Fanar) packages unicode-uthmanic-font-{shubah,warsh,qalun}-narration 1.0.0, committed as resources/riwayah-text/ with manifest.json. Import has no permission gate.',
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }

    public function down(): void
    {
        DB::table('content_sources')->where('code', self::CODE)->delete();
    }
};
