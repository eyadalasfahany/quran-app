<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * ADR 0123: word meanings («الميسر في غريب القرآن الكريم», Itqan asset 145, CC BY-NC-ND 4.0). The granted source
 * is used for the resources FK and the attribution the app shows; the CSV is committed under database/data/word-meanings/.
 */
return new class extends Migration
{
    private const string CODE = 'itqan-muyassar-gharib';

    public function up(): void
    {
        if (DB::table('content_sources')->where('code', self::CODE)->exists()) {
            return;
        }

        $now = now();

        DB::table('content_sources')->insert([
            'code' => self::CODE,
            'name' => 'Al-Muyassar fi Gharib al-Quran (Itqan)',
            'licence_url' => 'https://creativecommons.org/licenses/by-nc-nd/4.0/',
            'attribution_ar' => '«الميسر في غريب القرآن الكريم»، مجمع الملك فهد لطباعة المصحف الشريف، عبر منصة إتقان (CC BY-NC-ND 4.0)',
            'attribution_en' => 'Al-Muyassar fi Gharib al-Quran, King Fahd Glorious Qur\'an Printing Complex, via Itqan (CC BY-NC-ND 4.0)',
            'permission_status' => 'granted',
            'notes' => 'ADR 0123: Itqan package muyassar-of-ghareeb-al-quran 1.2.0, committed as database/data/word-meanings/ with SOURCE.md. Import has no permission gate.',
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }

    public function down(): void
    {
        DB::table('content_sources')->where('code', self::CODE)->delete();
    }
};
