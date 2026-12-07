<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * ADR 0111: prayer fiqh uses content_sources for the resources FK only; import never checks permission.
 */
return new class extends Migration
{
    private const string CODE = 'prayer-fiqh';

    public function up(): void
    {
        if (DB::table('content_sources')->where('code', self::CODE)->exists()) {
            return;
        }

        $now = now();

        DB::table('content_sources')->insert([
            'code' => self::CODE,
            'name' => 'Prayer fiqh (salah ahkam)',
            'licence_url' => 'https://example.invalid/prayer-fiqh-local',
            'attribution_ar' => '',
            'attribution_en' => '',
            'permission_status' => 'granted',
            'notes' => 'ADR 0111: local reviewed JSON at apps/api/database/data/prayer-fiqh/; no permission gate on import.',
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }

    public function down(): void
    {
        DB::table('content_sources')->where('code', self::CODE)->delete();
    }
};
