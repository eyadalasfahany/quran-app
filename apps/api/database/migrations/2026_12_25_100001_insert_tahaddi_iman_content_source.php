<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * ADR 0155: the quiz questions of «تحدي الإيمان» (Ramy El-Shabory). The repository has no licence and nobody was asked; the
 * developer accepted that on 25 Dec 2026. The licence column is NOT NULL, so the app's page is recorded there. The pack is
 * withdrawn if the author objects.
 */
return new class extends Migration
{
    private const string CODE = 'tahaddi-iman';

    public function up(): void
    {
        if (DB::table('content_sources')->where('code', self::CODE)->exists()) {
            return;
        }

        $now = now();

        DB::table('content_sources')->insert([
            'code' => self::CODE,
            'name' => 'Tahaddi al-Iman (Ramy El-Shabory)',
            'licence_url' => 'https://ramyelshabory.github.io/islamic-quiz-game/',
            'attribution_ar' => 'هذا السؤال وإجابته من تطبيق تحدي الإيمان',
            'attribution_en' => 'Questions and answers from Tahaddi al-Iman',
            'permission_status' => 'pending',
            'notes' => 'ADR 0155: no licence and no permission asked; the developer accepted that on 25 Dec 2026. Withdraw the pack if the author objects.',
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }

    public function down(): void
    {
        DB::table('content_sources')->where('code', self::CODE)->delete();
    }
};
