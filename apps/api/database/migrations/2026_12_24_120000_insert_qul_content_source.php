<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * ADR 0144: QUL (Quranic Universal Library, Tarteel) is the source of the tafsirs Quran Foundation does not have.
 */
return new class extends Migration
{
    private const string CODE = 'qul';

    public function up(): void
    {
        if (DB::table('content_sources')->where('code', self::CODE)->exists()) {
            return;
        }

        $now = now();

        DB::table('content_sources')->insert([
            'code' => self::CODE,
            'name' => 'Quranic Universal Library (QUL)',
            'licence_url' => 'https://qul.tarteel.ai/resources/tafsir',
            'attribution_ar' => 'مكتبة QUL من ترتيل، qul.tarteel.ai',
            'attribution_en' => 'Quranic Universal Library (QUL) by Tarteel, qul.tarteel.ai',
            'permission_status' => 'granted',
            'notes' => 'ADR 0144: tafsirs 498 (al-Biqa\'i) and 491 (Ibn Juzayy), each marked «Public domain» on its QUL page on 24 Dec 2026. Committed under database/data/tafsirs/ with SOURCE.md.',
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }

    /**
     * No-op: the row may be referenced by resources, and a rollback must not delete them.
     */
    public function down(): void
    {
        // Intentionally empty.
    }
};
