<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * ADR 0043 A2 (amended 15 Dec 2026): the 99 names are cut by code from Sunan al-Tirmidhi 3507
 * in the pinned fawazahmed0/hadith-api text the app already ships (Unlicense), so the list is granted.
 */
return new class extends Migration
{
    private const string CODE = 'names-tirmidhi';

    public function up(): void
    {
        DB::table('content_sources')->where('code', self::CODE)->update([
            'licence_url' => 'https://github.com/fawazahmed0/hadith-api/blob/df57907be35291c91ad6a6691180e22ca9920784/LICENSE',
            'attribution_ar' => 'المصدر: سنن الترمذي، الحديث ٣٥٠٧ (fawazahmed0/hadith-api، الترخيص: Unlicense)',
            'attribution_en' => 'Source: Sunan al-Tirmidhi, hadith 3507 (fawazahmed0/hadith-api, Unlicense)',
            'permission_status' => 'granted',
            'notes' => 'ADR 0043 amendment (15 Dec 2026): names cut by code from the pinned Tirmidhi edition; see apps/api/database/data/names/SOURCE.md.',
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        DB::table('content_sources')->where('code', self::CODE)->update([
            'licence_url' => 'https://example.invalid/names-pending',
            'attribution_ar' => '',
            'attribution_en' => '',
            'permission_status' => 'pending',
            'notes' => 'Awaiting step N1 (edition, transcriber, reviewer) and rights decision. See apps/api/database/data/names/SOURCE.md.',
            'updated_at' => now(),
        ]);
    }
};
