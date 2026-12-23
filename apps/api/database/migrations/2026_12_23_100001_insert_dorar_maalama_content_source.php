<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * ADR 0140: the quiz questions of «المعلمة» (Dorar). No written permission yet; the developer accepted the risk on 23 Dec 2026.
 * The licence column is NOT NULL, so the Dorar site is recorded there. The pack is withdrawn if Dorar objects.
 */
return new class extends Migration
{
    private const string CODE = 'dorar-maalama';

    public function up(): void
    {
        if (DB::table('content_sources')->where('code', self::CODE)->exists()) {
            return;
        }

        $now = now();

        DB::table('content_sources')->insert([
            'code' => self::CODE,
            'name' => "Al-Ma'lama (Dorar)",
            'licence_url' => 'https://dorar.net',
            'attribution_ar' => 'هذا السؤال وإجابته من الدرر السنية',
            'attribution_en' => 'Questions and answers from Dorar (dorar.net)',
            'permission_status' => 'pending',
            'notes' => 'ADR 0140: no written permission yet; the developer accepted the risk on 23 Dec 2026. Withdraw the pack if Dorar objects.',
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }

    public function down(): void
    {
        DB::table('content_sources')->where('code', self::CODE)->delete();
    }
};
